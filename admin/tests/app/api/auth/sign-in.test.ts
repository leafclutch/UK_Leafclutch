import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  getAuthenticatorAssuranceLevel: vi.fn(),
  getSession: vi.fn(),
  recordAuthAudit: vi.fn(),
  apiRequest: vi.fn(),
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
vi.mock("@/lib/auth/audit", () => ({ recordAuthAudit: h.recordAuthAudit }))
vi.mock("@/lib/api/http", () => ({ apiRequest: h.apiRequest }))
vi.mock("@/lib/auth/server", () => ({
  setAdminSessionFromResponse: h.setAdminSessionFromResponse,
}))

import { POST } from "@/app/api/auth/sign-in/route"
import { ApiError } from "@/lib/api/errors"

const BASE = "https://admin.leafclutch.test"

function request(body: unknown, origin: string | null = BASE): Request {
  const headers: Record<string, string> = { "content-type": "application/json" }
  if (origin) headers.origin = origin

  return new Request(`${BASE}/api/auth/sign-in`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  })
}

function differentEmail(): string {
  return `${crypto.randomUUID()}@example.com`
}

const SESSION = {
  session: { aal: "aal2", idle_expires_at: "2026-12-09T12:00:00.000Z" },
  user: { id: "user-1" },
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")

  h.signInWithPassword.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null })
  h.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: "aal2", nextLevel: "aal2" },
  })
  h.getSession.mockResolvedValue({ data: { session: { access_token: "token" } } })
  h.recordAuthAudit.mockResolvedValue(undefined)
  h.apiRequest.mockResolvedValue(SESSION)
  h.setAdminSessionFromResponse.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("sign-in happy path", () => {
  it("exchanges the Supabase session and sets the admin cookie at aal2", async () => {
    const response = await POST(request({ email: "staff@example.com", password: "secret" }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ step: "done" })
    expect(h.apiRequest).toHaveBeenCalledWith("/auth/session", { method: "POST", token: "token" })
    expect(h.setAdminSessionFromResponse).toHaveBeenCalledWith(SESSION)
  })

  it("asks for the authenticator code when the session needs MFA", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal2" },
    })

    const response = await POST(request({ email: "staff@example.com", password: "secret" }))

    await expect(response.json()).resolves.toEqual({ step: "mfa" })
    expect(h.setAdminSessionFromResponse).not.toHaveBeenCalled()
  })

  it("asks for first-time enrolment when no factor exists", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal1" },
    })

    const response = await POST(request({ email: "new@example.com", password: "secret" }))

    await expect(response.json()).resolves.toEqual({ step: "enrol", email: "new@example.com" })
  })

  it("normalises the email before it is used", async () => {
    await POST(request({ email: "  Staff@Example.COM ", password: "secret" }))

    expect(h.signInWithPassword).toHaveBeenCalledWith({
      email: "staff@example.com",
      password: "secret",
    })
  })
})

describe("sign-in failures", () => {
  it("rejects a bad email or password without touching Supabase", async () => {
    const response = await POST(request({ email: "not-an-email", password: "" }))

    expect(response.status).toBe(422)
    expect(h.signInWithPassword).not.toHaveBeenCalled()
  })

  it("records a failed attempt and returns invalid_credentials", async () => {
    h.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "bad" } })

    const response = await POST(request({ email: differentEmail(), password: "wrong" }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "invalid_credentials" },
    })
    expect(h.recordAuthAudit).toHaveBeenCalledWith(
      expect.objectContaining({ event: "sign_in_failed" }),
    )
  })

  it("passes a failed session exchange through with its contract code", async () => {
    h.apiRequest.mockRejectedValue(
      new ApiError({ status: 503, code: "dependency_unavailable", message: "Down" }),
    )

    const response = await POST(request({ email: differentEmail(), password: "secret" }))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "dependency_unavailable" },
    })
  })

  it("refuses a request from another site", async () => {
    const response = await POST(
      request({ email: "a@b.co", password: "secret" }, "https://evil.test"),
    )

    expect(response.status).toBe(403)
    expect(h.signInWithPassword).not.toHaveBeenCalled()
  })

  it("reports unconfigured auth instead of throwing", async () => {
    vi.stubEnv("SUPABASE_URL", "")

    const response = await POST(request({ email: "a@b.co", password: "secret" }))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "auth_unconfigured" } })
  })

  it("returns 401 when the exchange succeeds without a token", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } })

    const response = await POST(request({ email: "staff@example.com", password: "secret" }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invalid_token" } })
  })

  it("refuses a session the backend answers below aal2", async () => {
    h.apiRequest.mockResolvedValue({
      session: { aal: "aal1", idle_expires_at: new Date().toISOString() },
      user: { id: "user-1" },
    })

    const response = await POST(request({ email: "staff@example.com", password: "secret" }))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "mfa_required" } })
    expect(h.setAdminSessionFromResponse).not.toHaveBeenCalled()
  })
})
