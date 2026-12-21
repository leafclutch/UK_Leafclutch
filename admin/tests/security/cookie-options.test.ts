import { afterEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  cookieStore: {
    getAll: vi.fn(() => []),
    set: vi.fn(),
  },
}))

vi.mock("@supabase/ssr", () => ({ createServerClient: h.createServerClient }))
vi.mock("next/headers", () => ({ cookies: async () => h.cookieStore }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.clearAllMocks()
})

async function loadCookieOptions() {
  return (await import("@/lib/auth/supabase/cookie-options")).SUPABASE_COOKIE_OPTIONS
}

describe("Supabase auth cookie flags (A-1)", () => {
  it("are HttpOnly, SameSite=Lax and scoped to the origin outside production", async () => {
    const options = await loadCookieOptions()

    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    })
    expect(options.secure).toBe(false)
  })

  it("add Secure in production so tokens never travel over cleartext", async () => {
    vi.stubEnv("NODE_ENV", "production")

    const options = await loadCookieOptions()

    expect(options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    })
  })

  it("passes the flags to createServerClient and forwards them unchanged on Set-Cookie", async () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    h.createServerClient.mockReturnValue({ auth: {} })

    const { createSupabaseServerClient } = await import("@/lib/auth/supabase/server")
    const options = await loadCookieOptions()

    await createSupabaseServerClient()

    expect(h.createServerClient).toHaveBeenCalledTimes(1)
    const call = h.createServerClient.mock.calls[0] as [string, string, { cookieOptions?: unknown }]
    expect(call[0]).toBe("https://project.supabase.co")
    expect(call[1]).toBe("sb_publishable_test")
    expect(call[2].cookieOptions).toEqual(options)

    // Every token write must carry the same flags, not the library default.
    const cookie = {
      name: "sb-project-auth-token",
      value: "token",
      options: { ...options, maxAge: 60 },
    }
    const setAll = (call[2] as unknown as { cookies: { setAll: (c: unknown[]) => void } }).cookies
      .setAll
    setAll([cookie])

    expect(h.cookieStore.set).toHaveBeenCalledWith(cookie.name, cookie.value, cookie.options)
  })
})
