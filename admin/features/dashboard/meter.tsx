import type { Tone } from "@/lib/tone"
import { cn } from "@/lib/utils"

/** The fill colour for a tone, shared by meters and status bars. */
export const meterFill: Record<Tone, string> = {
  neutral: "bg-primary",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-amber-400",
  danger: "bg-destructive",
  violet: "bg-violet",
}

/**
 * A labelled progress meter. One value against a known maximum, with the figure
 * and share on the same line so the number is never just a bar.
 */
export function Meter({
  label,
  value,
  max,
  tone,
  dot,
  className,
}: {
  label: string
  value: number
  max: number
  tone: Tone
  /** Optional status dot, for a meter that names a content state. */
  dot?: string
  className?: string
}) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          {dot ? (
            <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", dot)} />
          ) : null}
          <span className="truncate">{label}</span>
        </span>
        <span className="shrink-0 text-sm tabular-nums">
          <span className="font-semibold text-foreground">{value}</span>
          <span className="ml-2 text-muted-foreground">{percent}%</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
            meterFill[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
