import { describe, expect, it } from "vitest"

import { toDashboardData } from "@/lib/api/dashboard-map"
import type { components } from "@/lib/api/schema"

type Summary = components["schemas"]["DashboardSummary"]

function summary(overrides: Partial<Summary> = {}): Summary {
  return {
    generated_at: "2026-12-16T09:00:00Z",
    window_days: 30,
    content: {
      pipeline: {
        draft: 2,
        in_review: 1,
        unpublished_changes: 3,
        published: 4,
        total: 10,
      },
      by_section: [
        {
          id: "proof-items",
          label: "Proof items",
          section: "Proof item",
          href: "/proof-items",
          total: 2,
          to_review: 1,
        },
        {
          id: "legal-pages",
          label: "Legal pages",
          section: "Legal page",
          href: "/legal-pages",
          total: 1,
          to_review: 0,
        },
      ],
      review_queue: {
        total: 120,
        items: [
          {
            id: "p1",
            title: "Leaf refit",
            collection: "projects",
            href: "/projects",
            status: "draft",
            section: "Project",
            owner: null,
            updated_at: "2026-12-15T09:00:00Z",
          },
        ],
      },
    },
    approvals: {
      active: 2,
      next_expiry: "2027-01-20",
      expiring: [
        {
          id: "a1",
          record_title: "Leaf refit",
          record_kind: "Project approval",
          href: "/projects/p1",
          expires_on: "2026-12-20",
          days_left: 4,
        },
        {
          id: "a2",
          record_title: "Figure",
          record_kind: "Proof approval",
          href: "/proof-items/f1",
          expires_on: "2026-12-22",
          days_left: 6,
        },
      ],
    },
    media: { total: 12, private: 3 },
    enquiries: {
      total: 6,
      new: 2,
      in_progress: 3,
      closed: 1,
      oldest_unanswered_days: 4,
    },
    staff: {
      active: 5,
      mfa_enrolled: 4,
      pending_invites: [
        {
          id: "i1",
          name: "Prince Shrestha",
          email: "prince@leafclutch.co.uk",
          role: "Editor",
          expires_at: "2026-12-20T10:00:00Z",
        },
      ],
    },
    activity: {
      publishes: 4,
      edits: 5,
      contributors: 2,
      last_change_at: "2026-12-15T09:00:00Z",
    },
    recent_activity: [
      {
        id: "r1",
        summary: "Published Leaf refit",
        actor: null,
        created_at: "2026-12-15T09:00:00Z",
      },
    ],
    ...overrides,
  }
}

describe("toDashboardData", () => {
  it("maps content counts and local routes", () => {
    const data = toDashboardData(summary())

    expect(data.review.pipeline).toEqual({
      draft: 2,
      in_review: 1,
      unpublished_changes: 3,
      published: 4,
      total: 10,
    })
    expect(data.review.total).toBe(120)
    expect(data.review.items[0]).toMatchObject({
      id: "p1",
      title: "Leaf refit",
      href: "/projects/p1",
      status: "draft",
      owner: "Unknown",
    })
    expect(data.review.items[0]?.updated).not.toBe("")
    expect(data.review.bySection).toEqual([
      { id: "proof", label: "Proof items", href: "/proof", total: 2, toReview: 1 },
      { id: "legal", label: "Legal pages", href: "/legal", total: 1, toReview: 0 },
    ])
  })

  it("maps approvals onto the approvals screen", () => {
    const data = toDashboardData(summary())

    expect(data.approvals.active).toBe(2)
    expect(data.approvals.nextExpiry).toBe("20 Jan")
    expect(data.approvals.expiring[0]).toMatchObject({
      recordTitle: "Leaf refit",
      recordKind: "Project approval",
      href: "/approvals?record=p1",
      expires: "20 Dec",
      daysLeft: 4,
    })
    expect(data.approvals.expiring[1]?.href).toBe("/approvals?record=f1")
  })

  it("maps the admin blocks from snake case", () => {
    const data = toDashboardData(summary())

    expect(data.enquiries).toEqual({
      new: 2,
      inProgress: 3,
      closed: 1,
      total: 6,
      oldestUnansweredDays: 4,
    })
    expect(data.media).toEqual({ total: 12, private: 3 })
    expect(data.staff?.active).toBe(5)
    expect(data.staff?.mfaEnrolled).toBe(4)
    expect(data.staff?.invites[0]).toMatchObject({
      role: "Editor",
      expires: "20 Dec",
    })
    expect(data.activity?.publishes).toBe(4)
    expect(data.activity?.edits).toBe(5)
    expect(data.activity?.contributors).toBe(2)
    expect(data.activity?.lastChange).not.toBe("")
    expect(data.recentActivity[0]).toMatchObject({
      summary: "Published Leaf refit",
      actor: "System",
    })
  })

  it("keeps the editor blocks empty", () => {
    const data = toDashboardData(
      summary({ enquiries: null, staff: null, activity: null, recent_activity: null }),
    )

    expect(data.enquiries).toBeNull()
    expect(data.staff).toBeNull()
    expect(data.activity).toBeNull()
    expect(data.recentActivity).toEqual([])
  })

  it("falls back to the approvals list when a href has no id", () => {
    const data = toDashboardData(
      summary({
        approvals: {
          active: 1,
          next_expiry: null,
          expiring: [
            {
              id: "a1",
              record_title: "Leaf refit",
              record_kind: "Project approval",
              href: "",
              expires_on: "2026-12-20",
              days_left: 4,
            },
          ],
        },
      }),
    )

    expect(data.approvals.expiring[0]?.href).toBe("/approvals")
    expect(data.approvals.nextExpiry).toBeNull()
  })
})
