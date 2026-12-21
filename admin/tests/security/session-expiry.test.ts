import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ cookie: undefined as string | undefined }))

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (h.cookie === undefined ? undefined : { value: h.cookie }),
  }),
}))

import { readAdminSession } from "@/lib/auth/server"
import { signSession } from "@/lib/auth/session-cookie"

const SECRET = "test-secret-that-is-at-least-32-characters-long"

beforeEach(() => {
  vi.stubEnv("BFF_SESSION_SECRET", SECRET)
  vi.stubEnv("NODE_ENV", "test")
})

afterEach(() => {
  vi.unstubAllEnvs()
  h.cookie = undefined
})

describe("readAdminSession enforces the signed cookie expiry (A-8)", () => {
  it("accepts an unexpired session", async () => {
    h.cookie = signSession({
      sub: "user-1",
      aal: "aal2",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })

    await expect(readAdminSession()).resolves.toMatchObject({ sub: "user-1", aal: "aal2" })
  })

  it("rejects an expired session even when the signature is valid", async () => {
    h.cookie = signSession({ sub: "user-1", aal: "aal2", exp: Math.floor(Date.now() / 1000) - 60 })

    await expect(readAdminSession()).resolves.toBeNull()
  })

  it("rejects a tampered cookie", async () => {
    h.cookie = `${signSession({ sub: "user-1", aal: "aal2", exp: Math.floor(Date.now() / 1000) + 3600 })}x`

    await expect(readAdminSession()).resolves.toBeNull()
  })

  it("rejects a missing cookie", async () => {
    await expect(readAdminSession()).resolves.toBeNull()
  })
})
