"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * Marks a field with an uncommitted change: a soft amber tint, a sliding left
 * rail and an "Unsaved" label. Mirrors the treatment in `FieldGroupForm` so
 * hand-built forms (such as the enquiry triage panel) match it.
 */
export function DirtyField({
  dirty,
  className,
  children,
}: {
  dirty: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "relative rounded-lg transition-[background-color,box-shadow,padding] duration-200 ease-out",
        dirty && "bg-warning/[0.06] py-2 pr-3 pl-4",
        "before:pointer-events-none before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:origin-top before:rounded-full before:bg-warning before:transition-[transform,opacity] before:duration-200 before:ease-out",
        dirty ? "before:scale-y-100 before:opacity-100" : "before:scale-y-0 before:opacity-0",
        className,
      )}
    >
      {children}
      {dirty ? (
        <p className="mt-1.5 animate-in text-[11px] font-medium tracking-wider text-warning uppercase duration-200 fade-in-0 slide-in-from-top-1">
          Unsaved
        </p>
      ) : null}
    </div>
  )
}
