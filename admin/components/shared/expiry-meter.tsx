import { cn } from "@/lib/utils"

const WIDTH = ["w-0", "w-1/5", "w-2/5", "w-3/5", "w-4/5", "w-full"] as const

function barWidth(days: number): string {
  if (days <= 0) return WIDTH[0]
  if (days <= 7) return WIDTH[1]
  if (days <= 30) return WIDTH[2]
  if (days <= 60) return WIDTH[3]
  if (days <= 90) return WIDTH[4]
  return WIDTH[5]
}

/**
 * Thin days-left bar for approvals.
 *
 * `days` is the civil-day difference from today; `null` means the approval has
 * no expiry.
 */
export function ExpiryMeter({ days, className }: { days: number | null; className?: string }) {
  if (days === null) {
    return <span className={cn("text-sm text-muted-foreground", className)}>No expiry</span>
  }

  const tone = days <= 0 ? "bg-muted-foreground/40" : days <= 30 ? "bg-warning" : "bg-success"

  return (
    <span className={cn("flex w-full max-w-32 flex-col gap-1", className)}>
      <span className="text-sm text-muted-foreground tabular-nums">
        {days <= 0 ? "Expired" : `${days} ${days === 1 ? "day" : "days"}`}
      </span>
      <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full", tone, barWidth(days))} />
      </span>
    </span>
  )
}
