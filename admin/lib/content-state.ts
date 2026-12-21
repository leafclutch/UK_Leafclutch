import type { ApprovalSummary, ContentStatus } from "@/lib/api/types"
import type { Tone } from "@/lib/tone"

/**
 * What an editor sees, derived from the version pointers.
 *
 * The API only stores `draft` or `in_review` on a version. "Published" and
 * "unpublished changes" are read from the published pointer, so the UI must
 * derive them rather than expect a status field.
 */
export type ContentState = "draft" | "in_review" | "published" | "unpublished_changes"

type VersionPointers = {
  draft_state: ContentStatus
  draft_version_id: string | null
  published_version_id: string | null
}

/** The summary fields every collection screen reads from a list response. */
export type ContentRecord = VersionPointers & {
  id: string
  slug: string
  /** Latest saved version number, shown as the revision in editor footers. */
  revision: number
  /** Set on proof items, where the kind is fixed on the identity. */
  kind?: string | null
  /** Client approval for the draft version, where the collection uses one. */
  approval?: ApprovalSummary | null
  updatedBy: string
  updatedAt: string
}

export function contentState({
  draft_state,
  draft_version_id,
  published_version_id,
}: VersionPointers): ContentState {
  if (!published_version_id) return draft_state
  if (draft_version_id && draft_version_id !== published_version_id) {
    return "unpublished_changes"
  }

  return "published"
}

const LABELS: Record<ContentState, string> = {
  draft: "Draft",
  in_review: "In review",
  published: "Published",
  unpublished_changes: "Unpublished changes",
}

/** One tone per derived state, shared by every screen that shows a state. */
export const CONTENT_STATE_TONES: Record<ContentState, Tone> = {
  draft: "violet",
  in_review: "warning",
  published: "success",
  unpublished_changes: "info",
}

export function contentStateLabel(state: ContentState): string {
  return LABELS[state]
}
