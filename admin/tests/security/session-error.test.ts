import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ signOut: vi.fn() }))

vi.mock("@/lib/auth/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { signOut: h.signOut } }),
}))

import { GET } from "@/app/api/auth/session-error/route"

const BASE = "https://admin.leafclutch.test"
const PATH = "/api/auth/session-error?reason=expired"

function request(headers: Record<string, string> = {}): Request {
  return new Request(`${BASE}${PATH}`, { headers })
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
  h.signOut.mockResolvedValue({ error: null })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("session-error refuses cross-site sign-outs (A-10)", () => {
  it("rejects a cross-site embed before signing out", async () => {
    const response = await GET(request({ "sec-fetch-site": "cross-site" }))

    expect(response.status).toBe(403)
    expect(h.signOut).not.toHaveBeenCalled()
    expect(response.headers.get("set-cookie")).toBeNull()
  })

  it("rejects a same-site embed as well", async () => {
    const response = await GET(request({ "sec-fetch-site": "same-site" }))

    expect(response.status).toBe(403)
    expect(h.signOut).not.toHaveBeenCalled()
  })

  it("allows an in-app navigation and clears the session", async () => {
    const response = await GET(request({ "sec-fetch-site": "same-origin" }))

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(`${BASE}/login?reason=expired`)
    expect(h.signOut).toHaveBeenCalledTimes(1)
    expect(response.headers.get("set-cookie")).toContain("leafclutch_admin=;")
  })

  it("allows a direct address-bar visit", async () => {
    const response = await GET(request({ "sec-fetch-site": "none" }))

    expect(response.status).toBe(307)
    expect(h.signOut).toHaveBeenCalledTimes(1)
  })

  it("falls back to Referer when Sec-Fetch-Site is absent", async () => {
    const response = await GET(request({ referer: `${BASE}/dashboard` }))

    expect(response.status).toBe(307)
    expect(h.signOut).toHaveBeenCalledTimes(1)
  })

  it("fails closed for a headerless caller", async () => {
    const response = await GET(request())

    expect(response.status).toBe(403)
    expect(h.signOut).not.toHaveBeenCalled()
  })

  it("fails closed when APP_BASE_URL is unset and the header is absent", async () => {
    vi.stubEnv("APP_BASE_URL", "")

    const response = await GET(request({ referer: `${BASE}/dashboard` }))

    expect(response.status).toBe(403)
  })
})
