import { Activity } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { BentoTile } from "@/features/dashboard/bento-tile"
import type { ActivityOverview } from "@/lib/api/dashboard"
import { cn } from "@/lib/utils"

const LEGEND = [
  { key: "publishes", label: "Publishes", fill: "bg-success" },
  { key: "edits", label: "Edits", fill: "bg-info/80" },
] as const

/** What staff changed over the last six weeks, from the audit read already made. */
export function ActivitySummary({ activity }: { activity: ActivityOverview }) {
  const peak = Math.max(1, ...activity.weeks.map((week) => Math.max(week.publishes, week.edits)))
  const changes = activity.weeks.reduce((sum, week) => sum + week.publishes + week.edits, 0)

  return (
    <BentoTile
      label="Activity in the last six weeks"
      icon={Activity}
      tone="violet"
      title="Activity"
      description="Publishes and edits, week by week."
      className="md:col-span-6 lg:col-span-4"
      action={
        <Link
          href="/audit"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          Audit
        </Link>
      }
      bodyClassName="flex flex-col p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">
          {changes}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {changes === 1 ? "change" : "changes"} in six weeks
          </span>
        </p>
        <ul className="flex items-center gap-3" aria-hidden="true">
          {LEGEND.map((item) => (
            <li key={item.key} className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <span className={cn("size-2 rounded-full", item.fill)} />
              {item.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-4">
        <ul
          className="flex h-[92px] items-end gap-1.5 border-b border-border/40 pb-px"
          aria-label="Weekly publishes and edits"
        >
          {activity.weeks.map((week) => (
            <li key={week.label} className="flex h-full flex-1 items-end justify-center gap-1">
              <span
                className="w-3.5 rounded-t-full bg-success"
                style={{ height: `${Math.max(4, (week.publishes / peak) * 100)}%` }}
              />
              <span
                className="w-3.5 rounded-t-full bg-info/80"
                style={{ height: `${Math.max(4, (week.edits / peak) * 100)}%` }}
              />
              <span className="sr-only">
                {week.label}: {week.publishes} {week.publishes === 1 ? "publish" : "publishes"},{" "}
                {week.edits} {week.edits === 1 ? "edit" : "edits"}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
          {activity.weeks.map((week) => (
            <span
              key={week.label}
              className="flex-1 text-center text-sm whitespace-nowrap text-muted-foreground"
            >
              {week.label}
            </span>
          ))}
        </div>
      </div>
    </BentoTile>
  )
}
