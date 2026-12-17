import type { components } from "./schema"
import type { ContentStatus } from "./types"

type DashboardSummary = components["schemas"]["DashboardSummary"]
type ReviewedCollection = DashboardSummary["content"]["review_queue"]["items"][number]["collection"]

export type ReviewItem = {
  id: string
  title: string
  href: string
  section: string
  status: ContentStatus
  owner: string
  updated: string
}

type ExpiringApproval = {
  id: string
  recordTitle: string
  recordKind: string
  href: string
  expires: string
  daysLeft: number
}

type ActivityEntry = {
  id: string
  summary: string
  actor: string
  time: string
}

/** Derived content states across every reviewed collection. */
export type PipelineCounts = Record<ContentState, number> & { total: number }

type ContentState = "draft" | "in_review" | "published" | "unpublished_changes"

export type SectionCount = {
  id: string
  label: string
  href: string
  total: number
  toReview: number
}

export type EnquiryOverview = {
  new: number
  inProgress: number
  closed: number
  total: number
  oldestUnansweredDays: number | null
}

type MediaOverview = {
  total: number
  private: number
}

type PendingInvite = {
  id: string
  name: string
  email: string
  role: string
  expires: string
}

export type StaffOverview = {
  active: number
  mfaEnrolled: number
  invites: PendingInvite[]
}

export type ActivityOverview = {
  publishes: number
  edits: number
  contributors: number
  lastChange: string | null
}

export type DashboardData = {
  review: {
    items: ReviewItem[]
    /** Every non-published record; `items` is capped at 50. */
    total: number
    pipeline: PipelineCounts
    bySection: SectionCount[]
  }
  approvals: {
    expiring: ExpiringApproval[]
    active: number
    nextExpiry: string | null
  }
  enquiries: EnquiryOverview | null
  media: MediaOverview
  staff: StaffOverview | null
  activity: ActivityOverview | null
  recentActivity: ActivityEntry[]
}

/** The contract's section ids and hrefs are API paths, not admin routes. */
const SECTION_IDS: Record<string, string> = {
  "proof-items": "proof",
  "legal-pages": "legal",
}

const SECTION_HREFS: Record<string, string> = {
  sections: "/sections",
  services: "/services",
  projects: "/projects",
  "proof-items": "/proof",
  faqs: "/faqs",
  "legal-pages": "/legal",
}

function hrefFor(collection: ReviewedCollection, id: string): string {
  switch (collection) {
    case "projects":
      return `/projects/${id}`
    case "proof-items":
      return "/proof"
    case "faqs":
      return "/faqs"
    case "legal-pages":
      return "/legal"
    case "page-sections":
      return "/sections"
    case "services":
    case "service-categories":
      return "/services"
  }
}

/** An approval's wire href ends in the project or proof-item id. */
function approvalHref(href: string): string {
  const path = href.split(/[?#]/, 1)[0] ?? ""
  const id = path.split("/").filter(Boolean).pop()

  return id ? `/approvals?record=${encodeURIComponent(id)}` : "/approvals"
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/London",
})

function civilDate(value: string): string {
  return dateFormat.format(new Date(`${value}T00:00:00Z`))
}

const relative = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" })

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ""

  const minutes = Math.round((then - Date.now()) / 60_000)

  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute")

  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return relative.format(hours, "hour")

  return relative.format(Math.round(hours / 24), "day")
}

/** The single dashboard read, mapped onto the shapes the screen renders. */
export function toDashboardData(summary: DashboardSummary): DashboardData {
  const { content, approvals, media, enquiries, staff, activity, recent_activity } = summary
  const queue = content.review_queue

  return {
    review: {
      items: queue.items.map((item) => ({
        id: item.id,
        title: item.title,
        href: hrefFor(item.collection, item.id),
        section: item.section,
        status: item.status,
        owner: item.owner ?? "Unknown",
        updated: timeAgo(item.updated_at),
      })),
      total: queue.total,
      pipeline: { ...content.pipeline },
      bySection: content.by_section.map((row) => ({
        id: SECTION_IDS[row.id] ?? row.id,
        label: row.label,
        href: SECTION_HREFS[row.id] ?? "/sections",
        total: row.total,
        toReview: row.to_review,
      })),
    },
    approvals: {
      expiring: approvals.expiring.map((approval) => ({
        id: approval.id,
        recordTitle: approval.record_title,
        recordKind: approval.record_kind,
        href: approvalHref(approval.href),
        expires: civilDate(approval.expires_on),
        daysLeft: approval.days_left,
      })),
      active: approvals.active,
      nextExpiry: approvals.next_expiry ? civilDate(approvals.next_expiry) : null,
    },
    enquiries: enquiries
      ? {
          new: enquiries.new,
          inProgress: enquiries.in_progress,
          closed: enquiries.closed,
          total: enquiries.total,
          oldestUnansweredDays: enquiries.oldest_unanswered_days,
        }
      : null,
    media: { total: media.total, private: media.private },
    staff: staff
      ? {
          active: staff.active,
          mfaEnrolled: staff.mfa_enrolled,
          invites: staff.pending_invites.map((invite) => ({
            id: invite.id,
            name: invite.name,
            email: invite.email,
            role: invite.role,
            expires: dateFormat.format(new Date(invite.expires_at)),
          })),
        }
      : null,
    activity: activity
      ? {
          publishes: activity.publishes,
          edits: activity.edits,
          contributors: activity.contributors,
          lastChange: activity.last_change_at ? timeAgo(activity.last_change_at) : null,
        }
      : null,
    recentActivity: (recent_activity ?? []).map((entry) => ({
      id: entry.id,
      summary: entry.summary,
      actor: entry.actor ?? "System",
      time: timeAgo(entry.created_at),
    })),
  }
}
