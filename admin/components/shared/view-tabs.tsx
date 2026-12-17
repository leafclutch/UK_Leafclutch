"use client"

import { LayoutGroup } from "framer-motion"
import { useRef, type KeyboardEvent } from "react"
import { CountUp } from "@/components/shared/count-up"
import { TabIndicator } from "@/components/shared/tab-indicator"
import { cn } from "@/lib/utils"

/** Pill tabs with a sliding highlight and arrow-key navigation. */
export function ViewTabs({
  label,
  views,
  value,
  onChange,
  panelIdPrefix = "view-panel",
  counts,
}: {
  label: string
  views: readonly { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
  panelIdPrefix?: string
  /** Optional per-view record count shown in a fixed slot so tabs never shift. */
  counts?: Record<string, number>
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>())

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return

    event.preventDefault()
    const index = views.findIndex((entry) => entry.id === value)
    const offset = event.key === "ArrowRight" ? 1 : -1
    const next = views[(index + offset + views.length) % views.length]
    onChange(next.id)
    refs.current.get(next.id)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      className="flex w-max gap-0.5 rounded-full border border-border/60 bg-card p-[5px] shadow-card"
    >
      <LayoutGroup id={`view-tabs-${label}`}>
        {views.map((entry) => {
          const selected = value === entry.id

          return (
            <button
              key={entry.id}
              ref={(node) => {
                if (node) refs.current.set(entry.id, node)
                else refs.current.delete(entry.id)
              }}
              id={`view-tab-${entry.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${panelIdPrefix}-${entry.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(entry.id)}
              onKeyDown={handleKeyDown}
              className={cn(
                "relative h-10 cursor-pointer rounded-full px-[18px] text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                selected
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {selected ? <TabIndicator layoutId="view-tab-pill" /> : null}
              <span className="relative z-10 flex items-center gap-1">
                {entry.label}
                {counts ? (
                  <span className="w-6 shrink-0 text-center text-xs font-bold tabular-nums">
                    <CountUp value={counts[entry.id] ?? 0} />
                  </span>
                ) : null}
              </span>
            </button>
          )
        })}
      </LayoutGroup>
    </div>
  )
}
