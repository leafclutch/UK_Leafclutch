import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  APPROVAL_FILTERS,
  currentApproval,
  STATE_META,
  targetState,
} from "@/features/approvals/approval-state"
import type { Approval } from "@/lib/api/types"

function approval(overrides: Partial<Approval>): Approval {
  return {
    id: "a1",
    approved_by: "Client Contact",
    approved_on: "2026-11-01",
    expires_on: "2027-11-01",
    evidence_media_id: "22222222-2222-4222-8222-222222222222",
    created_at: "2026-11-01T09:00:00Z",
    ...overrides,
  } as Approval
}

describe("currentApproval", () => {
  it("returns null when no approval points at the version", () => {
    expect(currentApproval([approval({ project_version_id: "other" })], "v1")).toBeNull()
  })

  it("matches on either the project or the proof version pointer", () => {
    expect(currentApproval([approval({ project_version_id: "v1" })], "v1")?.id).toBe("a1")
    expect(currentApproval([approval({ proof_item_version_id: "v1" })], "v1")?.id).toBe("a1")
  })

  it("prefers the newest approval that has not been revoked", () => {
    const found = currentApproval(
      [
        approval({ id: "old", project_version_id: "v1", created_at: "2026-10-01T00:00:00Z" }),
        approval({ id: "new", project_version_id: "v1", created_at: "2026-11-01T00:00:00Z" }),
      ],
      "v1",
    )

    expect(found?.id).toBe("new")
  })

  it("falls back to an older live approval when the newest is revoked", () => {
    const found = currentApproval(
      [
        approval({ id: "old", project_version_id: "v1", created_at: "2026-10-01T00:00:00Z" }),
        approval({
          id: "new",
          project_version_id: "v1",
          created_at: "2026-11-01T00:00:00Z",
          revoked_at: "2026-11-05T00:00:00Z",
        }),
      ],
      "v1",
    )

    expect(found?.id).toBe("old")
  })

  it("still returns the newest record when every approval is revoked", () => {
    const found = currentApproval(
      [
        approval({
          id: "old",
          project_version_id: "v1",
          created_at: "2026-10-01T00:00:00Z",
          revoked_at: "2026-10-02T00:00:00Z",
        }),
        approval({
          id: "new",
          project_version_id: "v1",
          created_at: "2026-11-01T00:00:00Z",
          revoked_at: "2026-11-02T00:00:00Z",
        }),
      ],
      "v1",
    )

    expect(found?.id).toBe("new")
  })
})

describe("targetState", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-03T12:00:00Z"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("needs a decision when there is no approval", () => {
    expect(targetState(null)).toBe("needs_approval")
  })

  it("needs a decision when the approval was revoked", () => {
    expect(targetState(approval({ revoked_at: "2026-12-01T00:00:00Z" }))).toBe("needs_approval")
  })

  it("is inactive once the approval has expired", () => {
    expect(targetState(approval({ expires_on: "2026-12-02" }))).toBe("inactive")
  })

  it("is expiring within 30 days, including the boundary", () => {
    expect(targetState(approval({ expires_on: "2026-12-09" }))).toBe("expiring")
    expect(targetState(approval({ expires_on: "2027-01-02" }))).toBe("expiring")
    expect(targetState(approval({ expires_on: "2026-12-03" }))).toBe("expiring")
  })

  it("is active beyond 30 days, and when there is no expiry date", () => {
    expect(targetState(approval({ expires_on: "2027-02-01" }))).toBe("active")
    expect(targetState(approval({ expires_on: null }))).toBe("active")
  })
})

describe("approval presentation", () => {
  it("offers one filter per state plus all", () => {
    expect(APPROVAL_FILTERS.map((filter) => filter.value)).toEqual([
      "needs_approval",
      "expiring",
      "active",
      "inactive",
      "all",
    ])
  })

  it("gives every state a label and a tone", () => {
    expect(STATE_META.needs_approval).toEqual({ label: "Needs approval", tone: "warning" })
    expect(STATE_META.expiring).toEqual({ label: "Expiring soon", tone: "info" })
    expect(STATE_META.active).toEqual({ label: "Active", tone: "success" })
    expect(STATE_META.inactive).toEqual({ label: "Expired", tone: "neutral" })
  })
})
