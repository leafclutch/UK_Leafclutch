import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  signOut: vi.fn(),
  getSession: vi.fn(),
  recordAuthAudit: vi.fn(),
  readAdminSession: vi.fn(),
  clearAdminSession: vi.fn(),
}))

vi.mock("@/lib/auth/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { signOut: h.signOut, getSession: h.getSession },
  }),
}))
vi.mock("@/lib/auth/audit", () => ({ recordAuthAudit: h.recordAuthAudit }))
vi.mock("@/lib/auth/server", () => ({
  readAdminSession: h.readAdminSession,
  clearAdminSession: h.clearAdminSession,
}))

import { POST } from "@/app/api/auth/sign-out/route"

const BASE = "https://admin.leafclutch.test"

function request(origin: string | null = BASE): Request {
  return new Request(`${BASE}/api/auth/sign-out`, {
    method: "POST",
    headers: origin ? { origin } : {},
  })
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
  vi.stubEnv("AUTH_PREVIEW", "")

  h.signOut.mockResolvedValue({ error: null })
  h.getSession.mockResolvedValue({
    data: { session: { user: { id: "user-1", email: "staff@example.com" } } },
  })
  h.recordAuthAudit.mockResolvedValue(undefined)
  h.readAdminSession.mockResolvedValue({ sub: "user-1", aal: "aal2", exp: 0 })
  h.clearAdminSession.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("POST /api/auth/sign-out", () => {
  it("records the audit entry and clears both cookie sets", async () => {
    const response = await POST(request())

    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(h.recordAuthAudit).toHaveBeenCalledWith(
      expect.objectContaining({ event: "sign_out", email: "staff@example.com", userId: "user-1" }),
    )
    expect(h.signOut).toHaveBeenCalled()
    expect(h.clearAdminSession).toHaveBeenCalled()
  })

  it("still clears the session when Supabase has no session to sign out", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } })

    await POST(request())

    expect(h.recordAuthAudit).not.toHaveBeenCalled()
    expect(h.signOut).toHaveBeenCalled()
    expect(h.clearAdminSession).toHaveBeenCalled()
  })

  it("skips Supabase entirely in local preview", async () => {
    vi.stubEnv("SUPABASE_URL", "")
    vi.stubEnv("AUTH_PREVIEW", "1")

    await POST(request())

    expect(h.signOut).not.toHaveBeenCalled()
    expect(h.clearAdminSession).toHaveBeenCalled()
  })

  it("refuses a cross-site sign-out without clearing anything", async () => {
    const response = await POST(request("https://evil.test"))

    expect(response.status).toBe(403)
    expect(h.clearAdminSession).not.toHaveBeenCalled()
    expect(h.signOut).not.toHaveBeenCalled()
  })
})
