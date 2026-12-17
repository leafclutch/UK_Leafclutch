import { Inbox, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import type { Tone } from "@/lib/tone"
import { toneChip } from "@/lib/tone"
import { cn } from "@/lib/utils"

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  tone = "neutral",
  action,
  compact = false,
  className,
}: {
  title: string
  description?: string
  icon?: LucideIcon
  tone?: Tone
  action?: ReactNode
  compact?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed bg-muted/20 px-6 text-center",
        compact ? "py-8" : "py-12",
        className,
      )}
    >
      <span
        className={cn(
          "mx-auto flex size-11 items-center justify-center rounded-2xl",
          toneChip[tone],
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <p className="mt-4 text-base font-medium">{title}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-[46ch] text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}
