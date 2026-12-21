import type { ContentRecord, ContentState } from "@/lib/content-state"
import { contentState } from "@/lib/content-state"
import { asString } from "@/lib/forms"
import type { FormValues } from "@/lib/types/forms"

export type FaqStateFilter = "all" | ContentState

/** The FAQs to show, after the search and state filter. */
export function filterFaqs({
  records,
  values,
  query = "",
  state = "all",
}: {
  records: ContentRecord[]
  values: Record<string, FormValues>
  query?: string
  state?: FaqStateFilter
}): ContentRecord[] {
  const search = query.trim().toLowerCase()

  return records.filter((record) => {
    const entry = values[record.id]
    const matchesSearch =
      search === "" ||
      `${asString(entry?.question)} ${asString(entry?.answer)}`.toLowerCase().includes(search)
    const matchesState = state === "all" || contentState(record) === state

    return matchesSearch && matchesState
  })
}

/** One count per filter pill, including "all". */
export function countByState(records: ContentRecord[]): Record<FaqStateFilter, number> {
  const counts: Record<FaqStateFilter, number> = {
    all: records.length,
    draft: 0,
    in_review: 0,
    published: 0,
    unpublished_changes: 0,
  }

  for (const record of records) counts[contentState(record)] += 1

  return counts
}
