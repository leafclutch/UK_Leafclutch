import { describe, expect, it } from "vitest"

import { assertCollection, assertId } from "@/lib/api/id"

describe("assertId", () => {
  it("accepts a UUID", () => {
    expect(() => assertId("11111111-1111-4111-8111-111111111111")).not.toThrow()
  })

  it("rejects a non-UUID id, including a path-traversal one", () => {
    expect(() => assertId("r1")).toThrow()
    expect(() => assertId("../../users/11111111-1111-4111-8111-111111111111")).toThrow()
  })
})

describe("assertCollection", () => {
  it("accepts a registered collection", () => {
    expect(() => assertCollection("services")).not.toThrow()
    expect(() => assertCollection("site-settings")).not.toThrow()
    expect(() => assertCollection("service-categories")).not.toThrow()
  })

  it("rejects an unknown or path-traversal collection before it reaches a URL", () => {
    expect(() => assertCollection("users")).toThrow()
    expect(() => assertCollection("../users")).toThrow()
    expect(() => assertCollection("")).toThrow()
  })
})
