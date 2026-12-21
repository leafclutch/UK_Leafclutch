import { ArrowUpRight, CalendarClock, History } from "lucide-react"
import Link from "next/link"

import inReviewImage from "@/components/icons/dashboard_in_review.webp"
import liveContentImage from "@/components/icons/dashboard_live_content.webp"
import mediaImage from "@/components/icons/dashboard_media.webp"
import enquiriesImage from "@/components/icons/dashboard_new_enquiries.webp"
import publishedImage from "@/components/icons/dashboard_published.webp"
import unpublishedImage from "@/components/icons/dashboard_unpublished.webp"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ActivityStats } from "@/features/dashboard/activity-stats"
import { BentoTile, MetricTile } from "@/features/dashboard/bento-tile"
import { ContentPipeline } from "@/features/dashboard/content-pipeline"
import { EnquirySummary } from "@/features/dashboard/enquiry-summary"
import { ReviewQueue } from "@/features/dashboard/review-queue"
import { SectionSummary } from "@/features/dashboard/section-summary"
import { StaffSummary } from "@/features/dashboard/staff-summary"
import { loadDashboard } from "@/lib/api/dashboard"
import { requireSessionUser } from "@/lib/auth/server"
import { cn } from "@/lib/utils"

export const instant = false

export default async function DashboardPage() {
  const user = await requireSessionUser()
  const isAdmin = user.role === "admin"
  const data = await loadDashboard()

  const { pipeline } = data.review
  const live = pipeline.published + pipeline.unpublished_changes

  const newEnquiryNote =
    data.enquiries?.oldestUnansweredDays == null
      ? "Nothing waiting"
      : `Oldest ${data.enquiries.oldestUnansweredDays} ${data.enquiries.oldestUnansweredDays === 1 ? "day" : "days"}`

  return (
    <div className="flex w-full flex-1 flex-col gap-8">
      <PageHeader
        title={`Welcome, ${user.name}.`}
        description="A summary of the site, and what needs attention today."
      />

      <div className="reveal-stagger grid grid-cols-1 gap-3 md:grid-cols-6 lg:grid-cols-12 lg:gap-4">
        <ReviewQueue items={data.review.items} total={data.review.total} />

        <BentoTile
          label={`Approvals expiring soon: ${data.approvals.expiring.length}`}
          icon={CalendarClock}
          tone="warning"
          title="Approvals expiring soon"
          description={
            data.approvals.active === 0
              ? "No active approvals."
              : data.approvals.nextExpiry
                ? `${data.approvals.active} active · next expires ${data.approvals.nextExpiry}.`
                : `${data.approvals.active} active · none expiring soon.`
          }
          className="md:col-span-6 lg:col-span-4"
          bodyClassName={cn(
            "min-h-0 flex-1 overflow-y-auto p-2",
            data.approvals.expiring.length === 0 && "flex items-center justify-center",
          )}
          action={
            <span className="flex items-center gap-1">
              <span className="rounded-full bg-warning/10 px-3 py-1 text-sm font-medium text-warning tabular-nums">
                {data.approvals.expiring.length}
              </span>
              <Link
                href="/approvals"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
                )}
              >
                Approvals
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </span>
          }
        >
          {data.approvals.expiring.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarClock}
              tone="warning"
              title="Nothing expiring soon"
              description="Approvals will appear here before they expire."
              className="m-2"
            />
          ) : (
            <ul className="divide-y divide-border/50">
              {data.approvals.expiring.map((approval) => (
                <li key={approval.id}>
                  <Link
                    href={approval.href}
                    className="flex items-start justify-between gap-3 rounded-xl px-3 py-3 transition-colors duration-200 outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">
                        {approval.recordTitle}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                        {approval.recordKind} · expires {approval.expires}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap tabular-nums",
                        approval.daysLeft <= 7
                          ? "bg-destructive/10 text-destructive"
                          : "bg-warning/10 text-warning",
                      )}
                    >
                      {approval.daysLeft} {approval.daysLeft === 1 ? "day" : "days"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </BentoTile>

        {isAdmin && data.enquiries ? (
          <MetricTile
            href="/enquiries"
            image={enquiriesImage}
            tone="info"
            label="New enquiries"
            value={data.enquiries.new}
            note={newEnquiryNote}
            variant="dark"
            className="md:col-span-3 lg:col-span-3"
          />
        ) : (
          <MetricTile
            href="/sections"
            image={inReviewImage}
            tone="warning"
            label="In review"
            value={pipeline.in_review}
            note="Waiting on a decision"
            className="md:col-span-3 lg:col-span-3"
          />
        )}

        {isAdmin && data.activity ? (
          <MetricTile
            href="/audit"
            image={publishedImage}
            tone="success"
            label="Published, 30 days"
            value={data.activity.publishes}
            note="Content publishes"
            variant="green"
            className="md:col-span-3 lg:col-span-3"
          />
        ) : (
          <MetricTile
            href="/sections"
            image={unpublishedImage}
            tone="info"
            label="Unpublished changes"
            value={pipeline.unpublished_changes}
            note="Edits not published yet"
            className="md:col-span-3 lg:col-span-3"
          />
        )}

        <MetricTile
          href="/sections"
          image={liveContentImage}
          tone="neutral"
          label="Content on the site"
          value={live}
          note={`${pipeline.total} records in total`}
          className="md:col-span-3 lg:col-span-3"
        />

        <MetricTile
          href="/media"
          image={mediaImage}
          tone="violet"
          label="Media"
          value={data.media.total}
          note={`${data.media.private} private`}
          variant="dark"
          className="md:col-span-3 lg:col-span-3"
        />

        <ContentPipeline pipeline={pipeline} />
        <SectionSummary sections={data.review.bySection} />

        {isAdmin && data.enquiries ? <EnquirySummary enquiries={data.enquiries} /> : null}
        {isAdmin && data.activity ? <ActivityStats activity={data.activity} /> : null}
        {isAdmin && data.staff ? <StaffSummary staff={data.staff} /> : null}

        {isAdmin ? (
          <BentoTile
            label="Recently changed"
            icon={History}
            tone="info"
            title="Recently changed"
            description="Latest edits across all sections."
            className="md:col-span-6 lg:col-span-12"
            bodyClassName="min-h-0"
            action={
              <Link
                href="/audit"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
                )}
              >
                Audit log
                <ArrowUpRight aria-hidden="true" />
              </Link>
            }
          >
            {data.recentActivity.length === 0 ? (
              <EmptyState
                compact
                icon={History}
                tone="info"
                title="No changes yet"
                description="Edits across the site will show up here."
                className="m-4"
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Change</TableHead>
                    <TableHead className="hidden @xl:table-cell">By</TableHead>
                    <TableHead className="pr-5 text-right">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentActivity.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="pl-5 text-pretty whitespace-normal">
                        {entry.summary}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground @xl:table-cell">
                        {entry.actor}
                      </TableCell>
                      <TableCell className="pr-5 text-right text-muted-foreground tabular-nums">
                        {entry.time}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </BentoTile>
        ) : null}
      </div>
    </div>
  )
}
