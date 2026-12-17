import { describe, expect, it } from "vitest"

import { actionFailure, unwrapResult } from "@/lib/actions/result"
import { ApiError } from "@/lib/api/errors"

describe("actionFailure", () => {
  it("turns a contract error into renderable copy", () => {
    const result = actionFailure(
      new ApiError({ status: 409, code: "version_conflict", message: "Stale" }),
    )

    expect(result).toEqual({
      ok: false,
      kind: "conflict",
      message: "Reload the latest version before saving again. Your change was not applied.",
    })
  })

  it("turns an unexpected throw into a retry message", () => {
    expect(actionFailure(new Error("boom"))).toEqual({
      ok: false,
      kind: "unknown",
      message: "The page could not be completed. Try again.",
    })
  })
})

describe("unwrapResult", () => {
  it("returns the data on success", () => {
    expect(unwrapResult({ ok: true, data: { id: "1" } })).toEqual({ id: "1" })
  })

  it("throws the action message on failure so TanStack Query surfaces it", () => {
    expect(() => unwrapResult({ ok: false, message: "Nope", kind: "server" })).toThrow("Nope")
  })
})
