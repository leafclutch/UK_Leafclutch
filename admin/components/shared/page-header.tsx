import { Badge } from "@/components/ui/badge"
import type { Tone } from "@/lib/tone"
import { toneSoft } from "@/lib/tone"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

export function PageHeader({
  title,
  description,
  badge,
  badgeTone = "neutral",
  meta,
  actions,
  footer,
}: {
  title: string
  description?: string
  badge?: string
  badgeTone?: Tone
  meta?: string
  actions?: ReactNode
  /** Secondary content under the description, such as record history. */
  footer?: ReactNode
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance text-primary sm:text-4xl">
            {title}
          </h1>
          {badge ? (
            <Badge
              variant="outline"
              className={cn(
                "gap-2 border-transparent px-3 shadow-sm transition-colors duration-200",
                toneSoft[badgeTone],
              )}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {badge}
            </Badge>
          ) : null}
        </div>
        {description ? (
          <p className="mt-2 max-w-[62ch] text-base text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
        {footer ? <div className="mt-2">{footer}</div> : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {actions}
        {meta ? <p className="text-sm text-muted-foreground tabular-nums">{meta}</p> : null}
      </div>
    </div>
  )
}
