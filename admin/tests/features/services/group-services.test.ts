import { describe, expect, it } from "vitest"

import { groupServices, listCategories, UNCATEGORISED } from "@/features/services/group-services"
import type { LoadedCollection } from "@/lib/api/content"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

function record(id: string): ContentRecord {
  return {
    id,
    slug: id,
    draft_state: "draft",
    draft_version_id: null,
    published_version_id: null,
    revision: 0,
    updatedBy: "You",
    updatedAt: "Just now",
  }
}

const categories: LoadedCollection = {
  records: [record("c1"), record("c2")],
  values: {
    c1: { name: "Design", description: "Visual work" },
    c2: { name: "Build", description: "" },
  },
}

const records = [record("s1"), record("s2"), record("s3")]
const values: Record<string, FormValues> = {
  s1: { category_id: "c1", title: "Brand system", short_description: "Identity and logo" },
  s2: { category_id: "c2", title: "Web build", short_description: "Marketing sites" },
  s3: { category_id: "", title: "Orphan service", short_description: "No category" },
}

describe("listCategories", () => {
  it("maps names and descriptions with a fallback", () => {
    expect(listCategories(categories)).toEqual([
      { id: "c1", label: "Design", description: "Visual work" },
      { id: "c2", label: "Build", description: "" },
    ])
  })
})

describe("groupServices", () => {
  const all = () => groupServices({ records, values, categories: listCategories(categories) })

  it("groups services into their category lanes, with uncategorised last", () => {
    const result = all()

    expect(result.lanes.map((lane) => [lane.id, lane.records.map((entry) => entry.id)])).toEqual([
      ["c1", ["s1"]],
      ["c2", ["s2"]],
      [UNCATEGORISED, ["s3"]],
    ])
    expect(result.counts).toMatchObject({ all: 3, c1: 1, c2: 1, [UNCATEGORISED]: 1 })
  })

  it("searches the title and short description", () => {
    const result = groupServices({
      records,
      values,
      categories: listCategories(categories),
      query: "logo",
    })

    expect(result.lanes).toHaveLength(1)
    expect(result.lanes[0]?.records.map((entry) => entry.id)).toEqual(["s1"])
  })

  it("filters to one category", () => {
    const result = groupServices({
      records,
      values,
      categories: listCategories(categories),
      category: "c2",
    })

    expect(result.lanes.map((lane) => lane.id)).toEqual(["c2"])
  })

  it("shows only uncategorised services when that filter is chosen", () => {
    const result = groupServices({
      records,
      values,
      categories: listCategories(categories),
      category: UNCATEGORISED,
    })

    expect(result.lanes.map((lane) => lane.id)).toEqual([UNCATEGORISED])
    expect(result.lanes[0]?.records.map((entry) => entry.id)).toEqual(["s3"])
  })

  it("returns no lanes when nothing matches", () => {
    const result = groupServices({
      records,
      values,
      categories: listCategories(categories),
      query: "nothing here",
    })

    expect(result.lanes).toEqual([])
    expect(result.total).toBe(3)
  })
})
