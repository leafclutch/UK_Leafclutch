import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { signSession, verifySession } from "@/lib/auth/session-cookie"

const SESSION = { sub: "user-1", aal: "aal2" as const, exp: 2_000_000_000 }
const STRONG = "a-secret-that-is-at-least-32-characters-long"

beforeEach(() => {
  delete process.env.BFF_SESSION_SECRET
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("BFF session secret validation (A-13)", () => {
  it("throws in development when a configured secret is too short", () => {
    vi.stubEnv("NODE_ENV", "test")
    vi.stubEnv("BFF_SESSION_SECRET", "short")

    expect(() => signSession(SESSION)).toThrow(/at least 32/)
  })

  it("throws in production when a configured secret is too short", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("BFF_SESSION_SECRET", "short")

    expect(() => signSession(SESSION)).toThrow(/at least 32/)
  })

  it("treats an empty configured secret as too short instead of falling back", () => {
    vi.stubEnv("NODE_ENV", "test")
    vi.stubEnv("BFF_SESSION_SECRET", "")

    expect(() => signSession(SESSION)).toThrow(/at least 32/)
  })

  it("keeps the dev fallback only when the secret is unset", () => {
    vi.stubEnv("NODE_ENV", "test")

    expect(verifySession(signSession(SESSION))).toEqual(SESSION)
  })

  it("requires a secret in production when it is unset", () => {
    vi.stubEnv("NODE_ENV", "production")

    expect(() => signSession(SESSION)).toThrow(/at least 32/)
  })

  it("accepts a strong configured secret and does not use the fallback", () => {
    vi.stubEnv("NODE_ENV", "test")
    vi.stubEnv("BFF_SESSION_SECRET", STRONG)

    const token = signSession(SESSION)

    expect(verifySession(token)).toEqual(SESSION)
  })
})
