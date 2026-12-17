import { describe, expect, it } from "vitest"

import { categoryLabel, categoryOptions } from "@/features/projects/category-options"
import type { LoadedCollection } from "@/lib/api/content"

function collection(values: Record<string, { name?: unknown }>): LoadedCollection {
  return {
    records: Object.keys(values).map((id) => ({ id }) as never),
    values: values as never,
  }
}

describe("categoryOptions", () => {
  it("maps each record to an option valued by id", () => {
    expect(categoryOptions(collection({ c1: { name: "Roofing" }, c2: { name: "Solar" } }))).toEqual(
      [
        { value: "c1", label: "Roofing" },
        { value: "c2", label: "Solar" },
      ],
    )
  })

  it("falls back to a readable label when the name is missing or not a string", () => {
    expect(categoryOptions(collection({ c1: {}, c2: { name: 42 } }))).toEqual([
      { value: "c1", label: "Untitled category" },
      { value: "c2", label: "Untitled category" },
    ])
  })

  it("returns no options for an empty collection", () => {
    expect(categoryOptions(collection({}))).toEqual([])
  })
})

describe("categoryLabel", () => {
  const options = [
    { value: "c1", label: "Roofing" },
    { value: "c2", label: "Solar" },
  ]

  it("finds the label for a stored id", () => {
    expect(categoryLabel(options, "c2")).toBe("Solar")
  })

  it("returns an empty string for an unknown or empty id", () => {
    expect(categoryLabel(options, "missing")).toBe("")
    expect(categoryLabel(options, "")).toBe("")
  })
})
