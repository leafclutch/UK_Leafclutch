import type { ReactNode } from "react"
import type { Tone } from "@/lib/tone"
import { toneSoft } from "@/lib/tone"
import { cn } from "@/lib/utils"

/** Small status or category label. Pair a tone with a dot when the label is a state. */
export function Chip({
  tone,
  dot = false,
  className,
  children,
}: {
  tone?: Tone
  dot?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm",
        tone ? toneSoft[tone] : "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}
