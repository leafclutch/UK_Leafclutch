import type { ReactNode } from "react"

import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/**
 * Detail-sheet building blocks. Operate surfaces stay consistent: one header
 * shape, one label/value list, one prose well across every inspector.
 */

/** Identity header: a leading visual, the title, a subtitle and status chips. */
export function DetailHeader({
  media,
  title,
  subtitle,
  chips,
  className,
}: {
  media?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  chips?: ReactNode
  className?: string
}) {
  return (
    <SheetHeader className={cn("gap-3 p-4", className)}>
      <div className="flex items-start gap-3">
        {media ? <div className="shrink-0">{media}</div> : null}
        <div className="min-w-0 flex-1">
          <SheetTitle className="text-base font-semibold tracking-[-0.01em]">{title}</SheetTitle>
          {subtitle ? (
            <SheetDescription className="mt-0.5 text-pretty">{subtitle}</SheetDescription>
          ) : null}
        </div>
      </div>
      {chips ? <div className="flex flex-wrap items-center gap-1.5">{chips}</div> : null}
    </SheetHeader>
  )
}

/** A titled block inside a detail sheet. Sections own their padding and top rule. */
export function DetailSection({
  title,
  description,
  className,
  children,
}: {
  title?: ReactNode
  description?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn("border-t px-4 py-5 first:border-t-0", className)}>
      {title || description ? (
        <div className="mb-3">
          {title ? <h3 className="text-sm font-semibold">{title}</h3> : null}
          {description ? (
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{description}</p>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/** Label/value rows: the label holds a fixed left column and the value wraps. */
export function DetailRows({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cn("grid gap-3", className)}>{children}</dl>
}

export function DetailRow({
  label,
  className,
  children,
}: {
  label: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-3", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  )
}

/** A muted block for prose such as a message or a note. */
export function DetailWell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn("rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-pretty", className)}
    >
      {children}
    </div>
  )
}
