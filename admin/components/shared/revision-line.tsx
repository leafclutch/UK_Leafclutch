"use client"

import { ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * The "Revision 4 · Sam · 3 Dec 2026, 14:05" line.
 */

export function RevisionLine({
  revision,
  updatedBy,
  updatedAt,
  className,
}: {
  revision: number
  updatedBy: string
  updatedAt: string
  className?: string
}) {
  return (
    <span className={cn("text-sm text-muted-foreground tabular-nums", className)}>
      Revision {revision} · {updatedBy} · {updatedAt}
    </span>
  )
}

/**
 * The revision line as the trigger for the version history. Opens a dialog by
 * default; pass `expanded` when it toggles an inline history panel instead.
 */
export function RevisionHistoryButton({
  revision,
  updatedBy,
  updatedAt,
  onClick,
  disabled = false,
  expanded,
  label,
  className,
}: {
  revision: number
  updatedBy: string
  updatedAt: string
  onClick: () => void
  disabled?: boolean
  /** Set for a panel toggle; omit when the button opens a dialog. */
  expanded?: boolean
  /** Screen-reader action text. Defaults to "Show version history". */
  label?: string
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      disabled={disabled}
      aria-haspopup={expanded === undefined ? "dialog" : undefined}
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        "group/revision h-auto gap-1 p-0 text-sm font-normal text-muted-foreground hover:text-foreground hover:no-underline",
        className,
      )}
    >
      <RevisionLine
        revision={revision}
        updatedBy={updatedBy}
        updatedAt={updatedAt}
        className="text-inherit"
      />
      <span className="sr-only">. {label ?? "Show version history"}</span>
      <ChevronRight
        aria-hidden="true"
        className={cn(
          "size-4 transition-[opacity,transform] duration-200 sm:opacity-0 sm:group-hover/revision:opacity-100 sm:group-focus-visible/revision:opacity-100",
          expanded && "rotate-90 opacity-100",
        )}
      />
    </Button>
  )
}
