"use client"

import { ArrowUpRight, GitBranch } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { buttonVariants } from "@/components/ui/button"
import type { PipelineCounts } from "@/lib/api/dashboard"
import { CONTENT_STATE_TONES, type ContentState } from "@/lib/content-state"
import { toneChip, toneText } from "@/lib/tone"
import { cn } from "@/lib/utils"

const STATES: { id: ContentState; label: string; stroke: string; dot: string }[] = [
  { id: "draft", label: "Draft", stroke: "stroke-violet", dot: "bg-violet" },
  { id: "in_review", label: "In review", stroke: "stroke-amber-400", dot: "bg-amber-400" },
  { id: "published", label: "Published", stroke: "stroke-success", dot: "bg-success" },
  {
    id: "unpublished_changes",
    label: "Unpublished changes",
    stroke: "stroke-info",
    dot: "bg-info",
  },
]

/** Where every content record sits in the draft → published workflow. */
export function ContentPipeline({ pipeline }: { pipeline: PipelineCounts }) {
  const [active, setActive] = useState<ContentState | null>(null)

  const total = pipeline.total || 1
  const live = pipeline.published + pipeline.unpublished_changes
  const livePercent = Math.round((live / total) * 100)
  const activeState = STATES.find((state) => state.id === active) ?? null

  const lengths = STATES.map((state) => (pipeline[state.id] / total) * 100)
  const segments = STATES.map((state, index) => ({
    ...state,
    length: lengths[index],
    offset: -lengths.slice(0, index).reduce((sum, value) => sum + value, 0),
  }))

  return (
    <section
      role="region"
      aria-label={`Content pipeline: ${pipeline.total} records`}
      className="@container relative isolate flex min-h-[150px] flex-col overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-border/50 ring-inset md:col-span-6 lg:col-span-6"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_110%_at_100%_0%,color-mix(in_oklab,var(--color-info)_9%,transparent),transparent_62%)]"
      />
      <header className="relative flex flex-wrap items-start gap-x-3 gap-y-4 border-b border-border/50 px-5 py-4">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-current/10 ring-inset",
            toneChip.info,
          )}
        >
          <GitBranch aria-hidden="true" className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-primary">
            Content pipeline
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {pipeline.total} records across the site.
          </p>
        </div>
        <Link
          href="/sections"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          All content
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </header>

      <div className="relative flex flex-1 flex-col items-center gap-5 p-5 @md:flex-row @md:gap-8">
        <div className="relative w-full max-w-[210px] shrink-0">
          <svg viewBox="0 0 100 100" className="w-full -rotate-90" aria-hidden="true">
            <circle
              cx={50}
              cy={50}
              r={40}
              pathLength={100}
              fill="none"
              strokeWidth={18}
              className="stroke-muted"
            />
            {segments.map((segment) =>
              segment.length > 0 ? (
                <circle
                  key={segment.id}
                  cx={50}
                  cy={50}
                  r={40}
                  pathLength={100}
                  fill="none"
                  strokeWidth={18}
                  strokeDasharray={`${Math.max(segment.length - 1.5, 0)} 100`}
                  strokeDashoffset={segment.offset - 0.75}
                  className={cn(
                    "cursor-pointer transition-opacity duration-200",
                    segment.stroke,
                    active && active !== segment.id && "opacity-25",
                  )}
                  onPointerEnter={() => setActive(segment.id)}
                  onPointerLeave={() => setActive(null)}
                />
              ) : null,
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            {activeState ? (
              <div>
                <p
                  className={cn(
                    "text-[30px] leading-none font-semibold tracking-[-0.04em] tabular-nums",
                    toneText[CONTENT_STATE_TONES[activeState.id]],
                  )}
                >
                  {pipeline[activeState.id]}
                </p>
                <p className="mt-1.5 text-sm font-medium">{activeState.label}</p>
                <p className="text-sm text-muted-foreground">
                  {Math.round((pipeline[activeState.id] / total) * 100)}% of records
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[32px] leading-none font-semibold tracking-[-0.04em] tabular-nums">
                  {livePercent}%
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">live</p>
              </div>
            )}
          </div>
        </div>

        <ul className="grid w-full grid-cols-1 gap-x-6 gap-y-1 @sm:grid-cols-2">
          {STATES.map((state) => (
            <li
              key={state.id}
              onPointerEnter={() => setActive(state.id)}
              onPointerLeave={() => setActive(null)}
              className={cn(
                "-mx-2 flex items-baseline justify-between gap-2 rounded-lg px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-muted/50",
                active && active !== state.id && "opacity-45",
              )}
            >
              <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn("size-2 shrink-0 rounded-full", state.dot)}
                />
                <span className="truncate">{state.label}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm font-semibold tabular-nums",
                  toneText[CONTENT_STATE_TONES[state.id]],
                )}
              >
                {pipeline[state.id]}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
