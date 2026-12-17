import { AlertTriangle } from "lucide-react"
import type { ReactNode } from "react"
import type { Tone } from "@/lib/tone"
import { toneChip } from "@/lib/tone"
import { cn } from "@/lib/utils"

export function ErrorState({
  title,
  description,
  reference,
  tone = "danger",
  action,
  className,
}: {
  title: string
  description: string
  reference?: string
  tone?: Tone
  action?: ReactNode
  className?: string
}) {
  return (
    <div role="alert" className={cn("rounded-2xl bg-card p-7 shadow-card sm:p-9", className)}>
      <span className={cn("flex size-11 items-center justify-center rounded-2xl", toneChip[tone])}>
        <AlertTriangle aria-hidden="true" className="size-5" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-balance">{title}</h1>
      <p className="mt-2 max-w-[54ch] text-[15px] text-pretty text-muted-foreground">
        {description}
      </p>
      {reference ? (
        <p className="mt-4 font-mono text-sm text-muted-foreground">Reference: {reference}</p>
      ) : null}
      {action ? <div className="mt-6 flex flex-wrap gap-2">{action}</div> : null}
    </div>
  )
}
