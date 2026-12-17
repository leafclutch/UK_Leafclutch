import { describe, expect, it } from "vitest"

import {
  asBoolean,
  asFormValueArray,
  asFormValues,
  asInputValue,
  asNumber,
  asString,
  asStringArray,
  cloneValues,
  getFieldValue,
  isFormValues,
  isSameValues,
  setFieldValue,
} from "@/lib/forms"

describe("value guards and coercions", () => {
  it("recognises a plain object and rejects arrays and null", () => {
    expect(isFormValues({ a: 1 })).toBe(true)
    expect(isFormValues([])).toBe(false)
    expect(isFormValues(null)).toBe(false)
    expect(isFormValues("x")).toBe(false)
  })

  it("falls back to an empty object or array", () => {
    expect(asFormValues(undefined)).toEqual({})
    expect(asFormValues(["a"])).toEqual({})
    expect(asFormValueArray("a")).toEqual([])
    expect(asFormValueArray(["a", "b"])).toEqual(["a", "b"])
  })

  it("coerces strings and numbers for inputs", () => {
    expect(asString("a")).toBe("a")
    expect(asString(3, "fallback")).toBe("fallback")
    expect(asInputValue(42)).toBe("42")
    expect(asInputValue("42")).toBe("42")
    expect(asInputValue(null)).toBe("")
  })

  it("coerces numbers and booleans strictly", () => {
    expect(asNumber(7)).toBe(7)
    expect(asNumber("7")).toBe(0)
    expect(asNumber(undefined, 5)).toBe(5)
    expect(asBoolean(true)).toBe(true)
    expect(asBoolean("true")).toBe(false)
    expect(asBoolean(undefined, true)).toBe(true)
  })

  it("keeps only string entries of an array", () => {
    expect(asStringArray(["a", 1, null, "b"])).toEqual(["a", "b"])
  })
})

describe("getFieldValue and setFieldValue", () => {
  it("reads a top-level field", () => {
    expect(getFieldValue({ title: "Hi" }, "title")).toBe("Hi")
  })

  it("follows dots into a nested payload", () => {
    const values = { seo: { title: "Hi", og: { alt: "Leaf" } } }

    expect(getFieldValue(values, "seo.og.alt")).toBe("Leaf")
  })

  it("returns undefined when a nested segment is missing or not an object", () => {
    expect(getFieldValue({ seo: "text" }, "seo.title")).toBeUndefined()
    expect(getFieldValue({}, "seo.title")).toBeUndefined()
  })

  it("writes a nested field without mutating the original", () => {
    const values = { seo: { title: "Hi" } }
    const next = setFieldValue(values, "seo.title", "Bye")

    expect(next).toEqual({ seo: { title: "Bye" } })
    expect(values).toEqual({ seo: { title: "Hi" } })
  })

  it("creates the nested payloads on the way down", () => {
    expect(setFieldValue({}, "seo.og.alt", "Leaf")).toEqual({ seo: { og: { alt: "Leaf" } } })
  })

  it("replaces a non-object segment instead of throwing", () => {
    expect(setFieldValue({ seo: "text" }, "seo.title", "Hi")).toEqual({ seo: { title: "Hi" } })
  })
})

describe("clone and compare", () => {
  it("clones deeply so an edit does not leak back", () => {
    const original = { a: { b: [1, 2] } }
    const copy = cloneValues(original)

    copy.a.b.push(3)

    expect(original.a.b).toEqual([1, 2])
  })

  it("compares by value, order-sensitive", () => {
    expect(isSameValues({ a: 1 }, { a: 1 })).toBe(true)
    expect(isSameValues({ a: 1 }, { a: 2 })).toBe(false)
    expect(isSameValues({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
  })
})
