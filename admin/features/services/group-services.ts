import type { LoadedCollection } from "@/lib/api/content"
import type { ContentRecord } from "@/lib/content-state"
import { asString } from "@/lib/forms"
import type { FormValues } from "@/lib/types/forms"

/** Pseudo-category for services with no category, or one that no longer exists. */
export const UNCATEGORISED = "__uncategorised"

type ServiceCategory = {
  id: string
  label: string
  description: string
}

type ServiceLane = ServiceCategory & {
  records: ContentRecord[]
}

export function listCategories(categories: LoadedCollection): ServiceCategory[] {
  return categories.records.map((record) => ({
    id: record.id,
    label: asString(categories.values[record.id]?.name) || "Untitled category",
    description: asString(categories.values[record.id]?.description),
  }))
}

function matchesSearch(
  record: ContentRecord,
  values: Record<string, FormValues>,
  search: string,
): boolean {
  if (search === "") return true

  const entry = values[record.id]

  return `${asString(entry?.title)} ${asString(entry?.short_description)}`
    .toLowerCase()
    .includes(search)
}

/** Split services into category lanes, honouring the search and category filter. */
export function groupServices({
  records,
  values,
  categories,
  query = "",
  category = "all",
}: {
  records: ContentRecord[]
  values: Record<string, FormValues>
  categories: ServiceCategory[]
  query?: string
  category?: string
}): {
  lanes: ServiceLane[]
  counts: Record<string, number>
  total: number
  uncategorised: number
} {
  const known = new Set(categories.map((entry) => entry.id))
  const categoryOf = (record: ContentRecord) => asString(values[record.id]?.category_id)
  const search = query.trim().toLowerCase()
  const matches = records.filter((record) => matchesSearch(record, values, search))
  const loose = records.filter((record) => !known.has(categoryOf(record)))

  const lanes = categories
    .filter((entry) => category === "all" || category === entry.id)
    .map((entry) => ({
      ...entry,
      records: matches.filter((record) => categoryOf(record) === entry.id),
    }))
    .filter((lane) => lane.records.length > 0)

  if (category === "all" || category === UNCATEGORISED) {
    const uncategorisedMatches = loose.filter((record) => matchesSearch(record, values, search))

    if (uncategorisedMatches.length > 0) {
      lanes.push({
        id: UNCATEGORISED,
        label: "Uncategorised",
        description: "Services that have not been given a category yet.",
        records: uncategorisedMatches,
      })
    }
  }

  const counts: Record<string, number> = {
    all: records.length,
    ...Object.fromEntries(
      categories.map((entry) => [
        entry.id,
        records.filter((record) => categoryOf(record) === entry.id).length,
      ]),
    ),
  }

  if (loose.length > 0) counts[UNCATEGORISED] = loose.length

  return { lanes, counts, total: records.length, uncategorised: loose.length }
}
