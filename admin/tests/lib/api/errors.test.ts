import { describe, expect, it } from "vitest"
import {
  apiErrorActionLabel,
  ApiError,
  describeApiError,
  isApiErrorPayload,
  toApiError,
} from "@/lib/api/errors"

function apiError(status: number, code: string, message = "Backend message") {
  return new ApiError({ status, code, message, requestId: "req-123" })
}

describe("describeApiError", () => {
  it("sends an expired session to sign-in", () => {
    const view = describeApiError(apiError(401, "invalid_token"))

    expect(view).toMatchObject({ kind: "unauthenticated", action: "sign-in" })
    expect(view.reference).toBe("req-123")
  })

  it("names the 12-hour idle timeout", () => {
    expect(describeApiError(apiError(401, "session_idle"))).toMatchObject({
      kind: "idle",
      title: "Signed out after 12 hours",
      action: "sign-in",
    })
  })

  it("sends a failed MFA check back to sign-in", () => {
    expect(describeApiError(apiError(403, "mfa_required"))).toMatchObject({
      kind: "mfa",
      action: "sign-in",
    })
  })

  it("sends a forbidden role back to the dashboard", () => {
    expect(describeApiError(apiError(403, "forbidden"))).toMatchObject({
      kind: "forbidden",
      action: "dashboard",
    })
  })

  it("asks for a reload on a version conflict", () => {
    expect(describeApiError(apiError(409, "version_conflict"))).toMatchObject({
      kind: "conflict",
      action: "reload",
    })
  })

  it("keeps the contract message for a blocked approval", () => {
    const view = describeApiError(apiError(409, "approval_required", "Approval is required."))

    expect(view).toMatchObject({
      kind: "conflict",
      title: "Approval required",
      description: "Approval is required.",
      action: "none",
    })
  })

  it("offers a retry when the dependency is unavailable", () => {
    expect(describeApiError(apiError(503, "dependency_unavailable"))).toMatchObject({
      kind: "unavailable",
      action: "retry",
    })
  })

  it("offers a retry for network and timeout failures", () => {
    expect(describeApiError(apiError(0, "network_error"))).toMatchObject({
      kind: "network",
      action: "retry",
    })
    expect(describeApiError(apiError(0, "request_timeout"))).toMatchObject({
      title: "The service took too long",
      action: "retry",
    })
  })

  it("falls back for an unknown failure", () => {
    expect(describeApiError(new Error("boom"))).toMatchObject({
      kind: "unknown",
      title: "Something went wrong",
      action: "retry",
    })
  })

  it("keeps the backend message for a validation failure", () => {
    expect(describeApiError(apiError(422, "validation_error", "Check the slug."))).toMatchObject({
      kind: "validation",
      description: "Check the slug.",
    })
  })

  it("labels a message the user cannot act on", () => {
    expect(describeApiError(apiError(409, "invalid_state", "No."))).toMatchObject({
      kind: "conflict",
      title: "That action is not available",
      action: "none",
    })
  })

  it("names known conflict titles and falls back for an unknown code", () => {
    expect(describeApiError(apiError(409, "media_in_use")).title).toBe("That file is in use")
    expect(describeApiError(apiError(409, "something_else")).title).toBe(
      "Could not complete this change",
    )
  })

  it("asks a throttled caller to retry", () => {
    expect(describeApiError(apiError(429, "rate_limited", "Slow down."))).toMatchObject({
      kind: "rate_limited",
      action: "retry",
    })
  })

  it("treats every other 5xx as a server failure", () => {
    expect(describeApiError(apiError(500, "boom"))).toMatchObject({
      kind: "server",
      action: "retry",
    })
  })

  it("passes an unrecognised 4xx message straight through", () => {
    expect(describeApiError(apiError(418, "teapot", "I am a teapot."))).toMatchObject({
      kind: "unknown",
      description: "I am a teapot.",
      action: "none",
    })
  })

  it("carries the request id as a reference for support", () => {
    expect(describeApiError(apiError(500, "boom")).reference).toBe("req-123")
  })
})

describe("toApiError", () => {
  it("parses the documented error envelope", () => {
    const error = toApiError(409, {
      error: {
        code: "version_conflict",
        message: "Stale version",
        fields: { title: "Required" },
        details: { expected: "v2" },
        request_id: "body-req",
      },
    })

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 409,
      code: "version_conflict",
      message: "Stale version",
      fields: { title: "Required" },
      details: { expected: "v2" },
      requestId: "body-req",
    })
  })

  it("prefers the body request id and falls back to the header one", () => {
    expect(
      toApiError(500, { error: { code: "internal_error", message: "x" } }, "header-req").requestId,
    ).toBe("header-req")
  })

  it("drops non-string field entries", () => {
    const error = toApiError(422, {
      error: { code: "validation_error", message: "x", fields: { good: "yes", bad: 1 } },
    })

    expect(error.fields).toEqual({ good: "yes" })
  })

  it("omits fields and details when they are empty or not an object", () => {
    const error = toApiError(422, {
      error: { code: "validation_error", message: "x", fields: {}, details: "no" },
    })

    expect(error.fields).toBeUndefined()
    expect(error.details).toBeUndefined()
  })

  it("maps an unparseable 5xx body to an internal error with staff-safe copy", () => {
    const error = toApiError(500, { unexpected: true }, "header-req")

    expect(error).toMatchObject({ code: "internal_error", requestId: "header-req" })
    expect(error.message).toMatch(/service is unavailable/i)
  })

  it("maps an unparseable 4xx body to a malformed request", () => {
    expect(toApiError(400, null).code).toBe("malformed_request")
  })
})

describe("isApiErrorPayload", () => {
  it("accepts only an error object with a code and message", () => {
    expect(isApiErrorPayload({ error: { code: "c", message: "m" } })).toBe(true)
    expect(isApiErrorPayload({ error: { code: "c" } })).toBe(false)
    expect(isApiErrorPayload({ error: "no" })).toBe(false)
    expect(isApiErrorPayload(null)).toBe(false)
  })
})

describe("apiErrorActionLabel", () => {
  it("has copy for every action but none", () => {
    expect(apiErrorActionLabel("sign-in")).toBe("Sign in again")
    expect(apiErrorActionLabel("retry")).toBe("Try again")
    expect(apiErrorActionLabel("none")).toBe("")
  })
})
