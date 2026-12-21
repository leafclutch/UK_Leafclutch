import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  getAuthenticatorAssuranceLevel: vi.fn(),
  listFactors: vi.fn(),
  challengeAndVerify: vi.fn(),
  unenroll: vi.fn(),
  enroll: vi.fn(),
  getSession: vi.fn(),
  apiRequest: vi.fn(),
  setAdminSessionFromResponse: vi.fn(),
}))

vi.mock("@/lib/auth/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getSession: h.getSession,
      mfa: {
        getAuthenticatorAssuranceLevel: h.getAuthenticatorAssuranceLevel,
        listFactors: h.listFactors,
        challengeAndVerify: h.challengeAndVerify,
        unenroll: h.unenroll,
        enroll: h.enroll,
      },
    },
  }),
}))
vi.mock("@/lib/api/http", () => ({ apiRequest: h.apiRequest }))
vi.mock("@/lib/auth/server", () => ({
  setAdminSessionFromResponse: h.setAdminSessionFromResponse,
}))

import { POST as verifyMfa } from "@/app/api/auth/mfa/verify/route"
import { POST as enrolMfa } from "@/app/api/auth/mfa/enrol/route"
import { ApiError } from "@/lib/api/errors"

const BASE = "https://admin.leafclutch.test"

function request(path: string, body: unknown): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify(body),
  })
}

const VERIFIED = {
  data: { all: [{ id: "factor-1", factor_type: "totp", status: "verified" }] },
}
const UNVERIFIED = {
  data: { all: [{ id: "factor-2", factor_type: "totp", status: "unverified" }] },
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")

  h.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: "aal2", nextLevel: "aal2" },
  })
  h.listFactors.mockResolvedValue(VERIFIED)
  h.challengeAndVerify.mockResolvedValue({ error: null })
  h.unenroll.mockResolvedValue({ error: null })
  h.enroll.mockResolvedValue({
    data: { totp: { qr_code: "<svg>code</svg>", secret: "ABCDEF" } },
    error: null,
  })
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

describe("POST /api/auth/mfa/verify", () => {
  it("verifies the code on the enrolled factor and finalises the session", async () => {
    const response = await verifyMfa(request("/api/auth/mfa/verify", { code: "123456" }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ step: "done" })
    expect(h.challengeAndVerify).toHaveBeenCalledWith({ factorId: "factor-1", code: "123456" })
    expect(h.setAdminSessionFromResponse).toHaveBeenCalled()
  })

  it("falls back to the unverified factor so a new authenticator can be saved", async () => {
    h.listFactors.mockResolvedValue(UNVERIFIED)

    await verifyMfa(request("/api/auth/mfa/verify", { code: "123456" }))

    expect(h.challengeAndVerify).toHaveBeenCalledWith({ factorId: "factor-2", code: "123456" })
  })

  it("sends the user to enrolment when no factor exists", async () => {
    h.listFactors.mockResolvedValue({ data: { all: [] } })

    const response = await verifyMfa(request("/api/auth/mfa/verify", { code: "123456" }))

    await expect(response.json()).resolves.toEqual({ step: "enrol" })
    expect(h.challengeAndVerify).not.toHaveBeenCalled()
  })

  it("rejects anything that is not six digits without touching Supabase", async () => {
    const response = await verifyMfa(request("/api/auth/mfa/verify", { code: "12345" }))

    expect(response.status).toBe(422)
    expect(h.listFactors).not.toHaveBeenCalled()
  })

  it("rejects a code the authenticator declines", async () => {
    h.challengeAndVerify.mockResolvedValue({ error: { message: "bad" } })

    const response = await verifyMfa(request("/api/auth/mfa/verify", { code: "123456" }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "invalid_code" } })
    expect(h.setAdminSessionFromResponse).not.toHaveBeenCalled()
  })
})

describe("POST /api/auth/mfa/enrol", () => {
  it("returns step done when the session is already at aal2", async () => {
    const response = await enrolMfa(request("/api/auth/mfa/enrol", {}))

    await expect(response.json()).resolves.toEqual({ step: "done" })
    expect(h.enroll).not.toHaveBeenCalled()
  })

  it("returns step mfa when a verified factor already exists", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal2" },
    })

    const response = await enrolMfa(request("/api/auth/mfa/enrol", {}))

    await expect(response.json()).resolves.toEqual({ step: "mfa" })
  })

  it("enrols a new factor and normalises the QR code to a data URL", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal1" },
    })

    const response = await enrolMfa(request("/api/auth/mfa/enrol", {}))
    const body = await response.json()

    expect(body).toMatchObject({ step: "enrol", secret: "ABCDEF" })
    expect(body.qrCode).toBe(
      `data:image/svg+xml;base64,${Buffer.from("<svg>code</svg>").toString("base64")}`,
    )
  })

  it("removes a stale unverified factor before enrolling a new one", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal1" },
    })
    h.listFactors.mockResolvedValue(UNVERIFIED)

    await enrolMfa(request("/api/auth/mfa/enrol", {}))

    expect(h.unenroll).toHaveBeenCalledWith({ factorId: "factor-2" })
    expect(h.enroll).toHaveBeenCalled()
  })

  it("reports a dependency failure when enrolment returns no data", async () => {
    h.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: "aal1", nextLevel: "aal1" },
    })
    h.enroll.mockResolvedValue({ data: null, error: { message: "no" } })

    const response = await enrolMfa(request("/api/auth/mfa/enrol", {}))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "dependency_unavailable" },
    })
  })

  it("passes a session-exchange failure through", async () => {
    h.apiRequest.mockRejectedValue(
      new ApiError({ status: 502, code: "bad_gateway", message: "No" }),
    )

    const response = await verifyMfa(request("/api/auth/mfa/verify", { code: "123456" }))

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "bad_gateway" } })
  })
})
