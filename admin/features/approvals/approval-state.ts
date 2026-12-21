import type { Approval } from "@/lib/api/types"
import { daysLeft } from "@/lib/time"
import type { Tone } from "@/lib/tone"

/** What a record's current draft needs, derived from its latest approval. */
export type TargetState = "needs_approval" | "expiring" | "active" | "inactive"

export type ApprovalFilter = TargetState | "all"

export const APPROVAL_FILTERS: { value: ApprovalFilter; label: string }[] = [
  { value: "needs_approval", label: "Needs approval" },
  { value: "expiring", label: "Expiring soon" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Expired" },
  { value: "all", label: "All" },
]

export const STATE_META: Record<TargetState, { label: string; tone: Tone }> = {
  needs_approval: { label: "Needs approval", tone: "warning" },
  expiring: { label: "Expiring soon", tone: "info" },
  active: { label: "Active", tone: "success" },
  inactive: { label: "Expired", tone: "neutral" },
}

/** The live approval for one version; the newest unrevoked record wins. */
export function currentApproval(approvals: Approval[], versionId: string): Approval | null {
  const matches = approvals.filter(
    (approval) => (approval.project_version_id ?? approval.proof_item_version_id) === versionId,
  )
  if (matches.length === 0) return null

  const newestFirst = [...matches].sort((left, right) =>
    right.created_at.localeCompare(left.created_at),
  )

  return newestFirst.find((approval) => !approval.revoked_at) ?? newestFirst[0] ?? null
}

/** A lapsed or revoked approval still blocks publishing, so it needs a decision. */
export function targetState(approval: Approval | null): TargetState {
  if (!approval || approval.revoked_at) return "needs_approval"

  const days = daysLeft(approval.expires_on)
  if (days !== null && days < 0) return "inactive"

  return days !== null && days <= 30 ? "expiring" : "active"
}
