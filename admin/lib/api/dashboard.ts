import "server-only"

import { cacheLife } from "next/cache"

import { SECTION_DEFINITIONS } from "@/config/section-fields"
import { contentState, type ContentState } from "@/lib/content-state"
import { asFormValues, asString } from "@/lib/forms"
import { daysLeft, londonToday } from "@/lib/time"
import type { FormValues } from "@/lib/types/forms"
import type { ContentStatus, EnquiryDetail } from "./types"
import { loadApprovalTargets, listApprovals, type ApprovalTarget } from "./approvals"
import { listAudit } from "./audit"
import { contentValues, listContent, readContent } from "./content"
import { listEnquiries } from "./enquiries"
import { listMedia } from "./media"
import { listInvites, listUsers } from "./users"
import type { Collection } from "./types"

export type ReviewItem = {
  id: string
  title: string
  href: string
  section: string
  status: ContentStatus
  owner: string
  updated: string
}

export type ExpiringApproval = {
  id: string
  recordTitle: string
  recordKind: string
  href: string
  expires: string
  daysLeft: number
}

export type ActivityEntry = {
  id: string
  summary: string
  actor: string
  time: string
  /** The record family the change touched, e.g. "service" or "user". */
  area: string
}

/** Derived content states across every reviewed collection. */
export type PipelineCounts = Record<ContentState, number> & { total: number }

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

export type MediaOverview = {
  total: number
  private: number
}

export type PendingInvite = {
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

export type ActivityWeek = {
  /** Short date of the week the bucket starts, for the chart axis. */
  label: string
  publishes: number
  edits: number
}

export type ActivityOverview = {
  publishes: number
  edits: number
  contributors: number
  lastChange: string | null
  /** Six weekly buckets, oldest first, for the activity chart. */
  weeks: ActivityWeek[]
}

export type DashboardData = {
  review: {
    items: ReviewItem[]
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

const REVIEWED_COLLECTIONS: { collection: Collection; section: string }[] = [
  { collection: "services", section: "Service" },
  { collection: "service-categories", section: "Service group" },
  { collection: "projects", section: "Project" },
  { collection: "proof-items", section: "Proof" },
  { collection: "faqs", section: "FAQ" },
  { collection: "legal-pages", section: "Legal page" },
  { collection: "page-sections", section: "Page section" },
]

/** The sections a staff member recognises, each linking to its index screen. */
const SECTION_GROUPS: {
  id: string
  label: string
  href: string
  collections: Collection[]
}[] = [
  { id: "sections", label: "Page sections", href: "/sections", collections: ["page-sections"] },
  {
    id: "services",
    label: "Services",
    href: "/services",
    collections: ["services", "service-categories"],
  },
  { id: "projects", label: "Projects", href: "/projects", collections: ["projects"] },
  { id: "proof", label: "Proof", href: "/proof", collections: ["proof-items"] },
  { id: "faqs", label: "FAQs", href: "/faqs", collections: ["faqs"] },
  { id: "legal", label: "Legal", href: "/legal", collections: ["legal-pages"] },
]

const SECTION_TITLE = new Map<string, string>(
  Object.values(SECTION_DEFINITIONS).map((section) => [section.type, section.title]),
)

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/London",
})

const relative = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" })

function titleFor(collection: Collection, values: FormValues): string {
  switch (collection) {
    case "service-categories":
      return asString(values.name) || "Untitled service group"
    case "proof-items": {
      const payload = asFormValues(values.payload)
      const kind = asString(payload.kind)

      if (kind === "figure") return asString(payload.label) || "Untitled figure"
      if (kind === "testimonial") return asString(payload.attribution_name) || "Untitled quote"
      return asString(payload.organisation_name) || "Untitled logo"
    }
    case "faqs":
      return asString(values.question) || "Untitled question"
    case "page-sections": {
      const payload = asFormValues(values.payload)
      return SECTION_TITLE.get(asString(payload.section_key)) ?? "Page section"
    }
    default:
      return asString(values.title) || "Untitled record"
  }
}

function hrefFor(collection: Collection, id: string): string {
  switch (collection) {
    case "projects":
      return `/projects/${id}`
    case "services":
    case "service-categories":
      return "/services"
    case "proof-items":
      return "/proof"
    case "faqs":
      return "/faqs"
    case "legal-pages":
      return "/legal"
    case "page-sections":
      return "/sections"
    case "products":
      return "/services"
    case "site-settings":
      return "/settings"
  }
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ""

  const minutes = Math.round((then - Date.now()) / 60_000)

  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute")

  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return relative.format(hours, "hour")

  return relative.format(Math.round(hours / 24), "day")
}

function stateOf(item: {
  draft_state: ContentStatus
  draft_version_id?: string | null
  published_version_id?: string | null
}) {
  return {
    draft_state: item.draft_state,
    draft_version_id: item.draft_version_id ?? null,
    published_version_id: item.published_version_id ?? null,
  }
}

type CollectionBatch = {
  collection: Collection
  summaries: Awaited<ReturnType<typeof listContent>>
  pending: ReviewItem[]
}

/**
 * One pass over the reviewed collections gives the review queue, the state
 * counts and the per-section totals, so the summary costs no extra reads.
 */
async function loadContentOverview(): Promise<{
  items: ReviewItem[]
  pipeline: PipelineCounts
  bySection: SectionCount[]
}> {
  const batches = await Promise.all(
    REVIEWED_COLLECTIONS.map(async ({ collection, section }): Promise<CollectionBatch> => {
      const summaries = await listContent(collection)
      const pendingSummaries = summaries.filter(
        (item) => contentState(stateOf(item)) !== "published",
      )

      const pending = await Promise.all(
        pendingSummaries.map(async (item) => {
          const detail = await readContent(collection, item.id)

          return {
            id: item.id,
            title: titleFor(collection, asFormValues(contentValues(detail))),
            href: hrefFor(collection, item.id),
            section,
            status: item.draft_state,
            owner: item.updated_by?.name ?? "Unknown",
            updated: timeAgo(item.updated_at),
          } satisfies ReviewItem
        }),
      )

      return { collection, summaries, pending }
    }),
  )

  const pipeline: PipelineCounts = {
    draft: 0,
    in_review: 0,
    published: 0,
    unpublished_changes: 0,
    total: 0,
  }

  for (const { summaries } of batches) {
    for (const item of summaries) {
      pipeline[contentState(stateOf(item))] += 1
      pipeline.total += 1
    }
  }

  const bySection = SECTION_GROUPS.map((group) => {
    let total = 0
    let toReview = 0

    for (const batch of batches) {
      if (!group.collections.includes(batch.collection)) continue
      total += batch.summaries.length
      toReview += batch.pending.length
    }

    return { id: group.id, label: group.label, href: group.href, total, toReview }
  })

  return {
    items: batches.flatMap((batch) => batch.pending),
    pipeline,
    bySection,
  }
}

function oldestUnansweredDays(enquiries: EnquiryDetail[]): number | null {
  const open = enquiries.filter((enquiry) => enquiry.status === "New")
  if (open.length === 0) return null

  const oldest = Math.min(...open.map((enquiry) => new Date(enquiry.created_at).getTime()))

  return Math.max(0, Math.floor((Date.now() - oldest) / 86_400_000))
}

function activityFrom(
  entries: Awaited<ReturnType<typeof listAudit>>,
  since: Date,
): ActivityOverview {
  const inWindow = entries.filter(
    (entry) => new Date(entry.created_at).getTime() >= since.getTime(),
  )
  const contentEntries = inWindow.filter((entry) => entry.action.startsWith("content."))
  const contributors = new Set(
    contentEntries.map((entry) => entry.actor?.id).filter((id): id is string => Boolean(id)),
  )

  const now = Date.now()
  const weeks: ActivityWeek[] = Array.from({ length: 6 }, (_, index) => ({
    label: new Date(now - (5 - index) * 604_800_000).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    }),
    publishes: 0,
    edits: 0,
  }))

  for (const entry of entries) {
    const age = now - new Date(entry.created_at).getTime()
    if (age < 0) continue

    const index = weeks.length - 1 - Math.floor(age / 604_800_000)
    if (index < 0) continue

    if (entry.action === "content.publish") weeks[index].publishes += 1
    else if (entry.action === "content.draft") weeks[index].edits += 1
  }

  return {
    publishes: inWindow.filter((entry) => entry.action === "content.publish").length,
    edits: inWindow.filter((entry) => entry.action === "content.draft").length,
    contributors: contributors.size,
    lastChange: entries[0] ? timeAgo(entries[0].created_at) : null,
    weeks,
  }
}

/**
 * The dashboard summary, composed from the list endpoints.
 *
 * Enquiries, the audit-derived activity and staff are Admin-only on the API,
 * so an Editor's dashboard skips them instead of failing the whole page.
 * `admin/docs/reviews/BACKEND_KNOWN_ISSUES.MD` §3 describes the single endpoint
 * that should replace these reads.
 */
export async function loadDashboard({ isAdmin }: { isAdmin: boolean }): Promise<DashboardData> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 60 })

  const since = new Date()
  since.setDate(since.getDate() - 30)

  // Read only the window the dashboard shows — the 30-day counts and the six
  // weekly chart buckets — rather than walking the whole 12-month retention.
  // `from` is a civil date, so step 42 days back in London, not UTC.
  const auditFromDate = new Date(`${londonToday()}T00:00:00Z`)
  auditFromDate.setUTCDate(auditFromDate.getUTCDate() - 42)
  const auditFrom = auditFromDate.toISOString().slice(0, 10)

  const [content, enquiries, approvals, recent, approvalTargets, media, users, invites] =
    await Promise.all([
      loadContentOverview(),
      isAdmin ? listEnquiries() : Promise.resolve([] as EnquiryDetail[]),
      listApprovals("active"),
      isAdmin ? listAudit({ from: auditFrom }) : Promise.resolve([]),
      loadApprovalTargets(),
      listMedia(),
      isAdmin ? listUsers() : Promise.resolve([]),
      isAdmin ? listInvites() : Promise.resolve([]),
    ])

  const targetByVersion = new Map<string, ApprovalTarget>()
  for (const target of approvalTargets) {
    for (const versionId of target.versionIds) {
      targetByVersion.set(versionId, target)
    }
  }

  const approvalsExpiring = approvals
    .flatMap((approval) => {
      if (!approval.expires_on) return []
      const days = daysLeft(approval.expires_on)
      if (days === null || days < 0 || days > 14) return []

      const versionId = approval.project_version_id ?? approval.proof_item_version_id ?? null
      const target = versionId ? targetByVersion.get(versionId) : undefined
      const recordKind =
        target?.collection === "projects"
          ? "Project approval"
          : target?.collection === "proof-items"
            ? "Proof approval"
            : "Client approval"

      return [
        {
          id: approval.id,
          recordTitle: target?.title ?? "Approved content",
          recordKind,
          href: target ? `/approvals?record=${target.id}` : "/approvals",
          expires: dateFormat.format(new Date(`${approval.expires_on}T00:00:00Z`)),
          daysLeft: days,
        },
      ]
    })
    .sort((left, right) => left.daysLeft - right.daysLeft)

  const enquiryOverview: EnquiryOverview | null = isAdmin
    ? {
        new: enquiries.filter((enquiry) => enquiry.status === "New").length,
        inProgress: enquiries.filter((enquiry) => enquiry.status === "In progress").length,
        closed: enquiries.filter((enquiry) => enquiry.status === "Closed").length,
        total: enquiries.length,
        oldestUnansweredDays: oldestUnansweredDays(enquiries),
      }
    : null

  const mediaOverview: MediaOverview = {
    total: media.length,
    private: media.filter((item) => item.visibility === "private").length,
  }

  const staffOverview: StaffOverview | null = isAdmin
    ? {
        active: users.filter((user) => !user.disabled_at).length,
        mfaEnrolled: users.filter((user) => !user.disabled_at && user.mfa_enrolled_at).length,
        invites: invites.map((invite) => ({
          id: invite.id,
          name: invite.name,
          email: invite.email,
          role: invite.role,
          expires: dateFormat.format(new Date(invite.expires_at)),
        })),
      }
    : null

  return {
    review: {
      items: content.items.sort((left, right) => left.title.localeCompare(right.title)),
      pipeline: content.pipeline,
      bySection: content.bySection,
    },
    approvals: {
      expiring: approvalsExpiring,
      active: approvals.length,
      nextExpiry: approvalsExpiring[0]?.expires ?? null,
    },
    enquiries: enquiryOverview,
    media: mediaOverview,
    staff: staffOverview,
    activity: isAdmin ? activityFrom(recent, since) : null,
    recentActivity: recent.slice(0, 5).map((entry) => ({
      id: entry.id,
      summary: entry.summary,
      actor: entry.actor?.name ?? "System",
      time: timeAgo(entry.created_at),
      area: entry.entity_type.replace(/[_-]/g, " "),
    })),
  }
}
