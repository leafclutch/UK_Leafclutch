import { describe, expect, it } from "vitest"

import { CONTENT_STATE_TONES, contentState, contentStateLabel } from "@/lib/content-state"

describe("contentState", () => {
  it("keeps the stored draft state when nothing is published", () => {
    expect(
      contentState({ draft_state: "draft", draft_version_id: "v1", published_version_id: null }),
    ).toBe("draft")

    expect(
      contentState({
        draft_state: "in_review",
        draft_version_id: "v1",
        published_version_id: null,
      }),
    ).toBe("in_review")
  })

  it("reports published when the draft is the published version", () => {
    expect(
      contentState({
        draft_state: "in_review",
        draft_version_id: "v1",
        published_version_id: "v1",
      }),
    ).toBe("published")
  })

  it("reports published when a published record has no draft pointer", () => {
    expect(
      contentState({ draft_state: "draft", draft_version_id: null, published_version_id: "v1" }),
    ).toBe("published")
  })

  it("reports unpublished changes when the draft differs from the published version", () => {
    expect(
      contentState({
        draft_state: "draft",
        draft_version_id: "v2",
        published_version_id: "v1",
      }),
    ).toBe("unpublished_changes")
  })
})

describe("content state presentation", () => {
  it("labels every derived state in sentence case", () => {
    expect(contentStateLabel("draft")).toBe("Draft")
    expect(contentStateLabel("in_review")).toBe("In review")
    expect(contentStateLabel("published")).toBe("Published")
    expect(contentStateLabel("unpublished_changes")).toBe("Unpublished changes")
  })

  it("gives every state one tone, and each tone a meaning", () => {
    expect(CONTENT_STATE_TONES).toEqual({
      draft: "violet",
      in_review: "warning",
      published: "success",
      unpublished_changes: "info",
    })
  })
})
