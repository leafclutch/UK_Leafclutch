import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  getAuthenticatorAssuranceLevel: vi.fn(),
  getSession: vi.fn(),
  apiRequest: vi.fn(),
  readInviteToken: vi.fn(),
  clearInviteToken: vi.fn(),
  setAdminSessionFromResponse: vi.fn(),
}))

vi.mock("@/lib/auth/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      signInWithPassword: h.signInWithPassword,
      getSession: h.getSession,
      mfa: { getAuthenticatorAssuranceLevel: h.getAuthenticatorAssuranceLevel },
    },
  }),
}))
vi.mock("@/lib/api/http", () => ({ apiRequest: h.apiRequest }))
vi.mock("@/lib/auth/server", () => ({
  readInviteToken: h.readInviteToken,
  clearInviteToken: h.clearInviteToken,
  setAdminSessionFromResponse: h.setAdminSessionFromResponse,
}))

import { POST } from "@/app/api/auth/accept-invite/route"
import { ApiError } from "@/lib/api/errors"

const BASE = "https://admin.leafclutch.test"
const PASSWORD = "a-long-enough-password"

function request(body: unknown): Request {
  return new Request(`${BASE}/api/auth/accept-invite`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")

  h.signInWithPassword.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null })
  h.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: "aal1", nextLevel: "aal1" },
  })
  h.getSession.mockResolvedValue({ data: { session: { access_token: "token" } } })
  h.apiRequest.mockResolvedValue({ user: { email: "invitee@example.com" } })
  h.readInviteToken.mockResolvedValue("invite-token")
  h.clearInviteToken.mockResolvedValue(undefined)
  h.setAdminSessionFromResponse.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("POST /api/auth/accept-invite", () => {
  it("accepts with the cookie token, signs in and clears the token", async () => {
    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ step: "enrol", email: "invitee@example.com" })
    expect(h.apiRequest).toHaveBeenCalledWith("/auth/invites/accept", {
      method: "POST",
      body: { token: "invite-token", password: PASSWORD },
    })
    expect(h.signInWithPassword).toHaveBeenCalledWith({
      email: "invitee@example.com",
      password: PASSWORD,
    })
    expect(h.clearInviteToken).toHaveBeenCalled()
  })

  it("finalises the session when the new account is already at aal2", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal2", nextLevel: "aal2" },
    })
    h.apiRequest.mockResolvedValue({
      session: { aal: "aal2", idle_expires_at: "2026-12-09T12:00:00.000Z" },
      user: { id: "user-1" },
    })

    const response = await POST(request({ password: PASSWORD }))

    await expect(response.json()).resolves.toEqual({ step: "done" })
    expect(h.setAdminSessionFromResponse).toHaveBeenCalled()
  })

  it("rejects a request with no invite cookie", async () => {
    h.readInviteToken.mockResolvedValue(null)

    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(410)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invite_expired" } })
    expect(h.apiRequest).not.toHaveBeenCalled()
  })

  it("rejects a password shorter than the minimum", async () => {
    const response = await POST(request({ password: "short" }))

    expect(response.status).toBe(422)
    expect(h.apiRequest).not.toHaveBeenCalled()
  })

  it("clears and reports an invalid invitation", async () => {
    h.apiRequest.mockRejectedValue(new ApiError({ status: 404, code: "not_found", message: "No" }))

    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invite_invalid" } })
    expect(h.clearInviteToken).toHaveBeenCalled()
  })

  it("clears and reports an expired invitation", async () => {
    h.apiRequest.mockRejectedValue(new ApiError({ status: 410, code: "gone", message: "No" }))

    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(410)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invite_expired" } })
    expect(h.clearInviteToken).toHaveBeenCalled()
  })

  it("passes any other contract failure straight through", async () => {
    h.apiRequest.mockRejectedValue(
      new ApiError({ status: 422, code: "weak_password", message: "Weak" }),
    )

    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "weak_password", message: "Weak" },
    })
  })

  it("clears the token when the follow-up sign-in fails", async () => {
    h.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "bad" } })

    const response = await POST(request({ password: PASSWORD }))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "dependency_unavailable" },
    })
    expect(h.clearInviteToken).toHaveBeenCalled()
  })
})
