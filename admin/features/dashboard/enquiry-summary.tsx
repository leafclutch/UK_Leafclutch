import { ArrowUpRight, Inbox } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { BentoTile } from "@/features/dashboard/bento-tile"
import { Meter, meterFill } from "@/features/dashboard/meter"
import type { EnquiryOverview } from "@/lib/api/dashboard"
import type { Tone } from "@/lib/tone"
import { cn } from "@/lib/utils"

const STATUS: { id: "new" | "inProgress" | "closed"; label: string; tone: Tone }[] = [
  { id: "new", label: "New", tone: "info" },
  { id: "inProgress", label: "In progress", tone: "warning" },
  { id: "closed", label: "Closed", tone: "success" },
]

/** The enquiry inbox as a status bar and three meters, plus the oldest wait. */
export function EnquirySummary({ enquiries }: { enquiries: EnquiryOverview }) {
  const waiting = enquiries.oldestUnansweredDays
  const total = enquiries.total || 1

  return (
    <BentoTile
      label={`Enquiries: ${enquiries.total} total`}
      icon={Inbox}
      tone="info"
      title="Enquiries"
      description="How enquiries are moving."
      className="md:col-span-6 lg:col-span-4"
      action={
        <Link
          href="/enquiries"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          Open
          <ArrowUpRight aria-hidden="true" />
        </Link>
      }
      bodyClassName="flex flex-col p-4"
    >
      <div
        className="flex h-3.5 overflow-hidden rounded-full bg-muted/60 ring-1 ring-border/40 ring-inset"
        role="img"
        aria-label={STATUS.map((status) => `${status.label} ${enquiries[status.id]}`).join(", ")}
      >
        {STATUS.map((status) =>
          enquiries[status.id] > 0 ? (
            <span
              key={status.id}
              className={cn(
                "h-full first:rounded-l-full last:rounded-r-full",
                meterFill[status.tone],
              )}
              style={{ width: `${(enquiries[status.id] / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>

      <div className="mt-4 flex-1 space-y-3">
        {STATUS.map((status) => (
          <Meter
            key={status.id}
            label={status.label}
            value={enquiries[status.id]}
            max={total}
            tone={status.tone}
          />
        ))}
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {waiting === null
          ? "Nothing waiting for a first reply."
          : `Oldest unanswered: ${waiting} ${waiting === 1 ? "day" : "days"}.`}
      </p>
    </BentoTile>
  )
}
