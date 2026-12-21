import { AuthSessionMissingError } from "@supabase/supabase-js"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  getAuthenticatorAssuranceLevel: vi.fn(),
  getSession: vi.fn(),
  recordAuthAudit: vi.fn(),
  apiRequest: vi.fn(),
  setAdminSessionFromResponse: vi.fn(),
}))

vi.mock("@/lib/auth/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      resetPasswordForEmail: h.resetPasswordForEmail,
      updateUser: h.updateUser,
      getSession: h.getSession,
      mfa: { getAuthenticatorAssuranceLevel: h.getAuthenticatorAssuranceLevel },
    },
  }),
}))
vi.mock("@/lib/auth/audit", () => ({ recordAuthAudit: h.recordAuthAudit }))
vi.mock("@/lib/api/http", () => ({ apiRequest: h.apiRequest }))
vi.mock("@/lib/auth/server", () => ({
  setAdminSessionFromResponse: h.setAdminSessionFromResponse,
}))

import { POST as requestReset } from "@/app/api/auth/reset-password/request/route"
import { POST as completeReset } from "@/app/api/auth/reset-password/complete/route"

const BASE = "https://admin.leafclutch.test"
const PASSWORD = "a-long-enough-password"

function request(path: string, body: unknown): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")

  h.resetPasswordForEmail.mockResolvedValue({ error: null })
  h.updateUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null })
  h.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: "aal2", nextLevel: "aal2" },
  })
  h.getSession.mockResolvedValue({ data: { session: { access_token: "token" } } })
  h.recordAuthAudit.mockResolvedValue(undefined)
  h.apiRequest.mockResolvedValue({
    session: { aal: "aal2", idle_expires_at: new Date(Date.now() + 3_600_000).toISOString() },
    user: { id: "user-1" },
  })
  h.setAdminSessionFromResponse.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("POST /api/auth/reset-password/request", () => {
  it("sends the recovery email back to the admin reset page", async () => {
    const response = await requestReset(
      request("/api/auth/reset-password/request", { email: "staff@example.com" }),
    )

    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(h.resetPasswordForEmail).toHaveBeenCalledWith("staff@example.com", {
      redirectTo: `${BASE}/admin/reset-password`,
    })
    expect(h.recordAuthAudit).toHaveBeenCalledWith(
      expect.objectContaining({ event: "password_reset", email: "staff@example.com" }),
    )
  })

  it("answers the same way for an address it does not know", async () => {
    h.resetPasswordForEmail.mockResolvedValue({ error: { message: "not found" } })

    const response = await requestReset(
      request("/api/auth/reset-password/request", { email: "nobody@example.com" }),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    // The send failed, so a password_reset must not be recorded.
    expect(h.recordAuthAudit).not.toHaveBeenCalled()
  })

  it("rejects a request that is not an email address", async () => {
    const response = await requestReset(
      request("/api/auth/reset-password/request", { email: "nope" }),
    )

    expect(response.status).toBe(422)
    expect(h.resetPasswordForEmail).not.toHaveBeenCalled()
  })
})

describe("POST /api/auth/reset-password/complete", () => {
  it("changes the password and finalises an aal2 session", async () => {
    const response = await completeReset(
      request("/api/auth/reset-password/complete", { password: PASSWORD }),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ step: "done" })
    expect(h.updateUser).toHaveBeenCalledWith({ password: PASSWORD })
    expect(h.setAdminSessionFromResponse).toHaveBeenCalled()
  })

  it("rejects a password outside the length bounds", async () => {
    const response = await completeReset(
      request("/api/auth/reset-password/complete", { password: "short" }),
    )

    expect(response.status).toBe(422)
    expect(h.updateUser).not.toHaveBeenCalled()
  })

  it("treats a missing recovery session as an expired link", async () => {
    h.updateUser.mockResolvedValue({ data: {}, error: new AuthSessionMissingError() })

    const response = await completeReset(
      request("/api/auth/reset-password/complete", { password: PASSWORD }),
    )

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invalid_token" } })
  })

  it("keeps any other failure on the form with a safe message", async () => {
    h.updateUser.mockResolvedValue({
      data: {},
      error: { status: 422, code: "weak_password", message: "Too weak" },
    })

    const response = await completeReset(
      request("/api/auth/reset-password/complete", { password: PASSWORD }),
    )

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: "weak_password",
        message: "The password could not be changed. Try again.",
      },
    })
  })

  it("returns step mfa when the changed session still needs a second factor", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal2" },
    })

    const response = await completeReset(
      request("/api/auth/reset-password/complete", { password: PASSWORD }),
    )

    await expect(response.json()).resolves.toEqual({ step: "mfa" })
  })
})
