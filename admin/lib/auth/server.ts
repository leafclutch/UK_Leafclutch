import "server-only"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cacheLife } from "next/cache"
import { ApiError, isApiError } from "@/lib/api/errors"
import { apiRequest } from "@/lib/api/http"
import type { AuthSessionResponse } from "@/lib/api/types"
import type { Role } from "@/config/navigation"
import { previewEnabled } from "@/lib/auth/env"
import { PREVIEW_USER, toSessionUser, type SessionUser } from "@/lib/auth/session"
import {
  INVITE_TOKEN_COOKIE,
  adminCookieName,
  inviteCookieOptions,
  isExpired,
  sessionCookieOptions,
  signSession,
  verifySession,
  type AdminSession,
} from "@/lib/auth/session-cookie"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

function idleSeconds(idleExpiresAt: string): number {
  const parsed = Date.parse(idleExpiresAt)
  if (Number.isNaN(parsed)) return 60 * 60 * 12

  return Math.max(1, Math.floor((parsed - Date.now()) / 1000))
}

export async function readAdminSession(): Promise<AdminSession | null> {
  const store = await cookies()
  const session = verifySession(store.get(adminCookieName())?.value)

  // Route handlers bypass the proxy, so the signed cookie's own expiry must be
  // enforced here too. Reading cookies already opts this render into request time.
  if (!session || isExpired(session)) return null

  return session
}

export async function setAdminSessionFromResponse(result: AuthSessionResponse): Promise<void> {
  const store = await cookies()
  const maxAge = idleSeconds(result.session.idle_expires_at)

  store.set(
    adminCookieName(),
    signSession({
      sub: result.user.id,
      aal: result.session.aal,
      exp: Math.floor(Date.now() / 1000) + maxAge,
    }),
    sessionCookieOptions(maxAge),
  )
}

export async function setPreviewSession(): Promise<void> {
  const store = await cookies()
  const maxAge = 60 * 60 * 12

  store.set(
    adminCookieName(),
    signSession({
      sub: PREVIEW_USER.id,
      aal: "aal2",
      exp: Math.floor(Date.now() / 1000) + maxAge,
    }),
    sessionCookieOptions(maxAge),
  )
}

export async function clearAdminSession(): Promise<void> {
  const store = await cookies()
  store.set(adminCookieName(), "", sessionCookieOptions(0))
}

export async function readInviteToken(): Promise<string | null> {
  const store = await cookies()
  return store.get(INVITE_TOKEN_COOKIE)?.value ?? null
}

export async function clearInviteToken(): Promise<void> {
  const store = await cookies()
  store.set(INVITE_TOKEN_COOKIE, "", inviteCookieOptions(0))
}

export async function readSupabaseAccessToken(): Promise<string | null> {
  // A preview session has no Supabase token. Preview is local-only and never
  // reachable in production, so it may call a stub or development API with the
  // token from `AUTH_PREVIEW_API_TOKEN`; unset, the API stays unreachable.
  if (previewEnabled()) return process.env.AUTH_PREVIEW_API_TOKEN || null

  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.auth.getSession()

  return data.session?.access_token ?? null
}

type SessionFailure = { status: number; code: string }

/**
 * Resolve the signed-in staff user, or describe why it failed.
 *
 * Pages turn a failure into a redirect; route handlers turn it into a 401/403
 * JSON so a `fetch` caller is not sent the login HTML.
 */
async function resolveSessionUser(): Promise<SessionUser | SessionFailure> {
  const admin = await readAdminSession()

  if (!admin) return { status: 401, code: "invalid_token" }

  if (previewEnabled() && admin.sub === PREVIEW_USER.id) return PREVIEW_USER

  if (admin.aal !== "aal2") return { status: 403, code: "mfa_required" }

  const token = await readSupabaseAccessToken()

  if (!token) return { status: 401, code: "invalid_token" }

  try {
    const result = await apiRequest<AuthSessionResponse>("/auth/me", { token })

    if (result.session.aal !== "aal2") return { status: 403, code: "mfa_required" }

    return toSessionUser(result.user)
  } catch (error) {
    // Only a 401/403 is a session verdict; a 500/503 must reach the caller.
    if (isApiError(error) && (error.status === 401 || error.status === 403)) {
      return { status: error.status, code: error.code }
    }

    throw error
  }
}

function isSessionFailure(value: SessionUser | SessionFailure): value is SessionFailure {
  return "status" in value
}

/**
 * Resolve the signed-in staff user for a page or action, redirecting to sign-in
 * when the session has ended or needs MFA.
 *
 * `use cache: private` keeps the resolved user in the browser for the session
 * and lets the framework prefetch it into the per-session App Shell, so a
 * revisit does not re-read `/auth/me`. Redirects on a cache miss throw, so only
 * a resolved user is cached; the backend still authorises every write.
 */
export async function requireSessionUser(): Promise<SessionUser> {
  "use cache: private"
  cacheLife({ stale: 300 })

  const result = await resolveSessionUser()

  if (isSessionFailure(result)) {
    if (result.status === 403 && result.code === "forbidden") redirect("/no-access")
    if (result.status === 403) redirect("/api/auth/session-error?reason=mfa")
    redirect(
      `/api/auth/session-error?reason=${result.code === "session_idle" ? "idle" : "expired"}`,
    )
  }

  return result
}

/**
 * The same guard for a JSON route handler: throw an `ApiError` (401/403)
 * instead of redirecting, so the caller receives an error body, not the sign-in
 * page, when its session has ended.
 */
export async function requireApiSessionUser(): Promise<SessionUser> {
  const result = await resolveSessionUser()

  if (isSessionFailure(result)) {
    throw new ApiError({
      status: result.status,
      code: result.code,
      message:
        result.code === "mfa_required"
          ? "Two-step verification is required."
          : result.status === 403
            ? "You do not have access."
            : "Sign in again to continue.",
    })
  }

  return result
}

export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireSessionUser()

  if (user.role !== role) redirect("/no-access")

  return user
}
