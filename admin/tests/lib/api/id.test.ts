import { describe, expect, it } from "vitest"

import { assertId } from "@/lib/api/id"

describe("assertId", () => {
  it("accepts a UUID", () => {
    expect(() => assertId("11111111-1111-4111-8111-111111111111")).not.toThrow()
  })

  it("rejects a non-UUID id, including a path-traversal one", () => {
    expect(() => assertId("r1")).toThrow()
    expect(() => assertId("../../users/11111111-1111-4111-8111-111111111111")).toThrow()
  })
})
