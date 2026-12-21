import { describe, expect, it } from "vitest"
import {
  isExpired,
  sessionCookieOptions,
  signSession,
  verifySession,
  type AdminSession,
} from "@/lib/auth/session-cookie"

const SESSION: AdminSession = {
  sub: "6e4d1f2a-3b4c-4d5e-8f90-123456789abc",
  aal: "aal2",
  exp: 1_900_000_000,
}

describe("admin session cookie", () => {
  it("round-trips a signed session", () => {
    process.env.BFF_SESSION_SECRET = "a".repeat(32)

    expect(verifySession(signSession(SESSION))).toEqual(SESSION)
  })

  it("rejects a tampered payload", () => {
    process.env.BFF_SESSION_SECRET = "b".repeat(32)

    const [payload, signature] = signSession(SESSION).split(".")
    const tampered = Buffer.from(JSON.stringify({ ...SESSION, sub: "other" })).toString("base64url")

    expect(verifySession(`${tampered}.${signature}`)).toBeNull()
    expect(verifySession(`${payload}.${"x".repeat(signature.length)}`)).toBeNull()
    expect(verifySession(undefined)).toBeNull()
  })

  it("treats the expiry as seconds", () => {
    expect(isExpired(SESSION, SESSION.exp * 1000 - 1)).toBe(false)
    expect(isExpired(SESSION, SESSION.exp * 1000)).toBe(true)
  })

  it("marks the cookie HttpOnly, SameSite=Lax and root-scoped", () => {
    expect(sessionCookieOptions(60)).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60,
    })
  })
})
