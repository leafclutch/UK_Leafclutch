import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  listFactors: vi.fn(),
  challengeAndVerify: vi.fn(),
  resetPasswordForEmail: vi.fn(),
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
      mfa: {
        listFactors: h.listFactors,
        challengeAndVerify: h.challengeAndVerify,
      },
      resetPasswordForEmail: h.resetPasswordForEmail,
    },
  }),
}))
vi.mock("@/lib/auth/audit", () => ({ recordAuthAudit: h.recordAuthAudit }))
vi.mock("@/lib/api/http", () => ({ apiRequest: h.apiRequest }))
vi.mock("@/lib/auth/server", () => ({
  setAdminSessionFromResponse: h.setAdminSessionFromResponse,
  requireSessionUser: vi.fn(),
}))

import { POST as signIn } from "@/app/api/auth/sign-in/route"
import { POST as verifyMfa } from "@/app/api/auth/mfa/verify/route"
import { POST as requestReset } from "@/app/api/auth/reset-password/request/route"

const BASE = "https://admin.leafclutch.test"

function jsonRequest(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  })
}

function unique(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}@example.com`
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")

  h.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "bad" } })
  h.recordAuthAudit.mockResolvedValue(undefined)
  h.resetPasswordForEmail.mockResolvedValue({ error: null })
  h.listFactors.mockResolvedValue({
    data: { all: [{ id: "factor-1", factor_type: "totp", status: "verified" }] },
  })
  h.challengeAndVerify.mockResolvedValue({ error: { message: "bad" } })
  h.getSession.mockResolvedValue({ data: { session: { access_token: "token" } } })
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

describe("BFF state-changing routes reject missing Origin (A-4)", () => {
  it("sign-in refuses a request with no Origin before touching credentials", async () => {
    const response = await signIn(
      jsonRequest("/api/auth/sign-in", { email: "staff@example.com", password: "secret" }),
    )

    expect(response.status).toBe(403)
    expect(h.signInWithPassword).not.toHaveBeenCalled()
  })

  it("MFA verify refuses a request with no Origin", async () => {
    const response = await verifyMfa(jsonRequest("/api/auth/mfa/verify", { code: "123456" }))

    expect(response.status).toBe(403)
    expect(h.challengeAndVerify).not.toHaveBeenCalled()
  })

  it("reset request refuses a request from another origin", async () => {
    const response = await requestReset(
      jsonRequest(
        "/api/auth/reset-password/request",
        { email: "staff@example.com" },
        { origin: "https://evil.test" },
      ),
    )

    expect(response.status).toBe(403)
    expect(h.resetPasswordForEmail).not.toHaveBeenCalled()
  })
})

describe("sign-in throttle cannot be bypassed by rotating X-Forwarded-For (A-3)", () => {
  it("uses the trusted right-most hop for the bucket", async () => {
    const email = unique("signin")

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await signIn(
        jsonRequest(
          "/api/auth/sign-in",
          { email, password: "wrong-password" },
          { origin: BASE, "x-forwarded-for": `10.0.0.${attempt}, 203.0.113.7` },
        ),
      )
      expect(response.status).toBe(401)
    }

    const blocked = await signIn(
      jsonRequest(
        "/api/auth/sign-in",
        { email, password: "wrong-password" },
        { origin: BASE, "x-forwarded-for": "10.0.0.99, 203.0.113.7" },
      ),
    )

    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0)
    expect(h.signInWithPassword).toHaveBeenCalledTimes(5)
  })

  it("gives a different trusted hop its own bucket", async () => {
    const email = unique("signin")
    const start = unique("ip")

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await signIn(
        jsonRequest(
          "/api/auth/sign-in",
          { email, password: "wrong-password" },
          { origin: BASE, "x-forwarded-for": `${start}, 203.0.113.7` },
        ),
      )
    }

    const otherHop = await signIn(
      jsonRequest(
        "/api/auth/sign-in",
        { email, password: "wrong-password" },
        { origin: BASE, "x-forwarded-for": `${start}, 203.0.113.8` },
      ),
    )

    expect(otherHop.status).toBe(401)
  })
})

describe("MFA verification is throttled per address (A-3)", () => {
  it("blocks the sixth code attempt", async () => {
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await verifyMfa(
        jsonRequest(
          "/api/auth/mfa/verify",
          { code: "123456" },
          { origin: BASE, "x-forwarded-for": ip },
        ),
      )
      expect(response.status).toBe(401)
    }

    const blocked = await verifyMfa(
      jsonRequest(
        "/api/auth/mfa/verify",
        { code: "123456" },
        { origin: BASE, "x-forwarded-for": ip },
      ),
    )

    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0)
    expect(h.challengeAndVerify).toHaveBeenCalledTimes(5)
  })

  it("clears the bucket once a code is accepted", async () => {
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`
    const send = () =>
      verifyMfa(
        jsonRequest(
          "/api/auth/mfa/verify",
          { code: "654321" },
          { origin: BASE, "x-forwarded-for": ip },
        ),
      )

    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect((await send()).status).toBe(401)
    }

    h.challengeAndVerify.mockResolvedValueOnce({ error: null })
    expect((await send()).status).toBe(200)

    // A fresh failure after success must be allowed, not inherited as a 6th.
    expect((await send()).status).toBe(401)
  })
})

describe("password reset requests are throttled (A-3)", () => {
  it("blocks the sixth request and stops sending email", async () => {
    const email = unique("reset")
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await requestReset(
        jsonRequest(
          "/api/auth/reset-password/request",
          { email },
          { origin: BASE, "x-forwarded-for": ip },
        ),
      )
      expect(response.status).toBe(200)
    }

    const blocked = await requestReset(
      jsonRequest(
        "/api/auth/reset-password/request",
        { email },
        { origin: BASE, "x-forwarded-for": ip },
      ),
    )

    expect(blocked.status).toBe(429)
    expect(h.resetPasswordForEmail).toHaveBeenCalledTimes(5)
  })
})
