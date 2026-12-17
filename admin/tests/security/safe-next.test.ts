import { describe, expect, it } from "vitest"

import { safeNext } from "@/lib/auth/safe-next"

describe("safeNext rejects off-site redirects (A-9)", () => {
  it("keeps an in-app path", () => {
    expect(safeNext("/enquiries?status=New")).toBe("/enquiries?status=New")
  })

  it("defaults when the parameter is missing", () => {
    expect(safeNext(undefined)).toBe("/")
  })

  it("rejects absolute URLs", () => {
    expect(safeNext("https://evil.test/login")).toBe("/")
  })

  it("rejects protocol-relative URLs", () => {
    expect(safeNext("//evil.test/login")).toBe("/")
  })

  it("rejects backslash normalisation bypasses", () => {
    expect(safeNext("/\\evil.test")).toBe("/")
    expect(safeNext("/\\\\evil.test")).toBe("/")
    expect(safeNext("/path\\to")).toBe("/")
  })

  it("rejects empty values", () => {
    expect(safeNext("")).toBe("/")
  })
})
