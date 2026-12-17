import { describe, expect, it } from "vitest"

import { countByState, filterFaqs } from "@/features/faqs/group-faqs"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

function record(
  id: string,
  pointers: Partial<
    Pick<ContentRecord, "draft_state" | "draft_version_id" | "published_version_id">
  >,
): ContentRecord {
  return {
    id,
    slug: id,
    draft_state: "draft",
    draft_version_id: null,
    published_version_id: null,
    revision: 0,
    updatedBy: "You",
    updatedAt: "Just now",
    ...pointers,
  }
}

const records = [
  record("draft", { draft_state: "draft" }),
  record("review", { draft_state: "in_review" }),
  record("live", { draft_version_id: "v1", published_version_id: "v1" }),
  record("changed", { draft_version_id: "v2", published_version_id: "v1" }),
]

const values: Record<string, FormValues> = {
  draft: { question: "How much does it cost?", answer: "It depends on the scope." },
  review: { question: "What is the timeline?", answer: "Usually two weeks." },
  live: { question: "Who owns the code?", answer: "You do, once it is paid for." },
  changed: { question: "Do you offer support?", answer: "Yes, monthly retainers." },
}

describe("filterFaqs", () => {
  it("returns every question for the default filter", () => {
    expect(filterFaqs({ records, values }).map((entry) => entry.id)).toEqual([
      "draft",
      "review",
      "live",
      "changed",
    ])
  })

  it("searches the question and the answer", () => {
    expect(filterFaqs({ records, values, query: "timeline" }).map((entry) => entry.id)).toEqual([
      "review",
    ])
    expect(filterFaqs({ records, values, query: "retainers" }).map((entry) => entry.id)).toEqual([
      "changed",
    ])
  })

  it("filters by derived state", () => {
    expect(filterFaqs({ records, values, state: "published" }).map((entry) => entry.id)).toEqual([
      "live",
    ])
    expect(
      filterFaqs({ records, values, state: "unpublished_changes" }).map((entry) => entry.id),
    ).toEqual(["changed"])
  })

  it("combines search and state", () => {
    expect(
      filterFaqs({ records, values, query: "code", state: "draft" }).map((entry) => entry.id),
    ).toEqual([])
  })
})

describe("countByState", () => {
  it("counts every derived state and the total", () => {
    expect(countByState(records)).toEqual({
      all: 4,
      draft: 1,
      in_review: 1,
      published: 1,
      unpublished_changes: 1,
    })
  })
})
