import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Signed admin-session cookie.
 *
 * The cookie carries only `{sub, aal, exp}`: no Supabase token and no role.
 * The role comes from `GET /auth/me`, so a stale cookie can never grant a role
 * the backend would refuse.
 */
export type AdminSession = {
  sub: string
  aal: "aal1" | "aal2"
  /** Unix seconds. */
  exp: number
}

export const SESSION_REASON_COOKIE = "leafclutch_session_reason"
export const INVITE_TOKEN_COOKIE = "leafclutch_invite"
export const PREVIEW_SUB = "00000000-0000-0000-0000-000000000000"

const DEV_FALLBACK_SECRET = "leafclutch-development-session-secret-not-for-production"

export function adminCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-leafclutch_admin" : "leafclutch_admin"
}

function sessionSecret(): string {
  const configured = process.env.BFF_SESSION_SECRET

  // A present-but-short secret is a misconfiguration in every environment;
  // falling back would hide it until it leaked into production.
  if (configured !== undefined) {
    if (configured.length < 32) {
      throw new Error("BFF_SESSION_SECRET must be at least 32 characters.")
    }

    return configured
  }

  if (process.env.NODE_ENV !== "production") return DEV_FALLBACK_SECRET

  throw new Error("BFF_SESSION_SECRET must be set to at least 32 characters in production.")
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url")
}

export function signSession(session: AdminSession): string {
  const payload = base64url(JSON.stringify(session))
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

export function verifySession(value: string | undefined): AdminSession | null {
  if (!value) return null

  const separator = value.lastIndexOf(".")
  if (separator <= 0) return null

  const payload = value.slice(0, separator)
  const signature = value.slice(separator + 1)
  if (!payload || !signature) return null

  const expected = createHmac("sha256", sessionSecret()).update(payload).digest()
  let received: Buffer

  try {
    received = Buffer.from(signature, "base64url")
  } catch {
    return null
  }

  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown
    if (typeof parsed !== "object" || parsed === null) return null

    const candidate = parsed as Record<string, unknown>
    if (typeof candidate.sub !== "string") return null
    if (candidate.aal !== "aal1" && candidate.aal !== "aal2") return null
    if (typeof candidate.exp !== "number" || !Number.isFinite(candidate.exp)) return null

    return { sub: candidate.sub, aal: candidate.aal, exp: candidate.exp }
  } catch {
    return null
  }
}

export function isExpired(session: AdminSession, now = Date.now()): boolean {
  return session.exp * 1000 <= now
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  }
}

export function inviteCookieOptions(maxAge = 900) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  }
}
