import "server-only"

import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { isApiError } from "@/lib/api/errors"
import { apiRequest } from "@/lib/api/http"
import type { AuthSessionResponse } from "@/lib/api/types"
import { getSupabaseConfig } from "@/lib/auth/env"
import { setAdminSessionFromResponse } from "@/lib/auth/server"
import { isThrottled, retryAfterSeconds } from "@/lib/auth/throttle"

type AssuranceStep = "done" | "mfa" | "enrol"

/** Auth bodies are a handful of fields; anything larger is refused, not buffered. */
const MAX_JSON_BYTES = 16 * 1024

/** Read the body up to a cap, without trusting a declared length. */
async function readBodyBounded(request: Request): Promise<string | null> {
  const declared = request.headers.get("content-length")
  if (declared !== null && Number(declared) > MAX_JSON_BYTES) return null

  if (!request.body) return ""

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break

    total += value.byteLength
    if (total > MAX_JSON_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }

  return new TextDecoder().decode(merged)
}

export async function readJson<T>(request: Request): Promise<T | null> {
  // Route handlers have no default body cap (unlike server actions' 1 MB), so
  // bound the read while streaming rather than buffering an unbounded body.
  const text = await readBodyBounded(request)
  if (text === null) return null

  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

export function authError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        request_id: crypto.randomUUID(),
      },
    },
    { status },
  )
}

/**
 * Same-origin check for the BFF's own form posts. SameSite=Lax already blocks
 * the session cookie cross-site; this also stops login CSRF on the public
 * routes. Fails closed: a request without an `Origin` (or with the app origin
 * unset) is treated as cross-origin.
 */
export function sameOrigin(request: Request): boolean {
  const configured = process.env.APP_BASE_URL
  if (!configured) return false

  const origin = request.headers.get("origin")
  if (!origin) return false

  try {
    return origin === new URL(configured).origin
  } catch {
    return false
  }
}

/** A 403 when a BFF form post did not come from the app origin, else null. */
export function requireSameOrigin(request: Request): NextResponse | null {
  return sameOrigin(request)
    ? null
    : authError(403, "forbidden", "This request came from another site.")
}

/** A 503 when Supabase auth is not configured, else null. */
export function requireSupabase(): NextResponse | null {
  return getSupabaseConfig()
    ? null
    : authError(503, "auth_unconfigured", "Authentication is not configured.")
}

/** A 429 with the retry hint when the throttle key is over its limit, else null. */
export function requireThrottle(
  key: string,
  message = "Too many attempts. Wait a few minutes and try again.",
): NextResponse | null {
  if (!isThrottled(key)) return null

  const response = authError(429, "rate_limited", message)
  response.headers.set("Retry-After", String(retryAfterSeconds(key)))
  return response
}

/**
 * Best-effort client IP for rate limiting. `X-Forwarded-For` is client-settable,
 * so prefer a platform header when configured and otherwise use the right-most
 * entry (the one the trusted proxy appended), never the spoofable first value.
 */
export function clientIp(request: Request): string {
  const header = process.env.TRUSTED_IP_HEADER
  if (header) {
    const value = request.headers.get(header)?.trim()
    if (value) return value
  }

  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const parts = forwarded.split(",")
    const last = parts[parts.length - 1]?.trim()
    if (last) return last
  }

  return "unknown"
}

/** Tell the sign-in screen whether the session needs MFA or first-time TOTP. */
export async function assuranceStep(supabase: SupabaseClient): Promise<AssuranceStep> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (data?.currentLevel === "aal2") return "done"
  if (data?.nextLevel === "aal2") return "mfa"

  return "enrol"
}

export async function enrolTotp(
  supabase: SupabaseClient,
): Promise<{ qrCode: string; secret: string } | null> {
  const { data: factors } = await supabase.auth.mfa.listFactors()
  const unverified = factors?.all.find(
    (factor) => factor.factor_type === "totp" && factor.status === "unverified",
  )

  if (unverified) {
    await supabase.auth.mfa.unenroll({ factorId: unverified.id })
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Leafclutch admin",
  })

  if (error || !data) return null

  return {
    qrCode: qrDataUrl(data.totp.qr_code),
    secret: data.totp.secret,
  }
}

/**
 * `qr_code` arrives either as raw SVG or as an SVG data URL, depending on the
 * auth server. Normalise it to one base64 data URL so the image always renders.
 */
function qrDataUrl(value: string): string {
  if (value.startsWith("data:image/svg+xml;base64,")) return value

  const svg = value.startsWith("data:") ? value.slice(value.indexOf(",") + 1) : value

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
}

/**
 * Exchange the Supabase session for the backend's session record, then set
 * the signed BFF cookie. The backend only accepts `aal2` for admin work.
 */
export async function finaliseSession(supabase: SupabaseClient): Promise<NextResponse> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token

  if (!token) return authError(401, "invalid_token", "Sign in again to continue.")

  try {
    const result = await apiRequest<AuthSessionResponse>("/auth/session", {
      method: "POST",
      token,
    })

    if (result.session.aal !== "aal2") {
      return authError(403, "mfa_required", "Two-step verification is required.")
    }

    await setAdminSessionFromResponse(result)

    return NextResponse.json({ step: "done" })
  } catch (error) {
    if (isApiError(error)) {
      return authError(error.status || 503, error.code, error.message)
    }

    throw error
  }
}
