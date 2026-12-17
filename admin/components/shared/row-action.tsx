"use client"

import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Tone } from "@/lib/tone"

/** The action's colour on a light background of the same colour. */
const toneAction: Record<Tone, string> = {
  neutral: "border-primary/20 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
  info: "border-info/20 bg-info/10 text-info hover:bg-info/15 hover:text-info",
  success: "border-success/20 bg-success/10 text-success hover:bg-success/15 hover:text-success",
  warning: "border-warning/20 bg-warning/10 text-warning hover:bg-warning/15 hover:text-warning",
  danger:
    "border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
  violet: "border-violet/20 bg-violet/10 text-violet hover:bg-violet/15 hover:text-violet",
}

/** One icon action in a table row, with its label as a tooltip. */
export function RowAction({
  label,
  tone,
  disabled = false,
  onSelect,
  children,
}: {
  label: string
  tone?: Tone
  disabled?: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            className={tone ? toneAction[tone] : undefined}
            onClick={(event) => {
              // The row itself is clickable; keep the action from also firing it.
              event.stopPropagation()
              onSelect()
            }}
          >
            {children}
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
