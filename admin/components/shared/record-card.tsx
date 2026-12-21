import type { LucideIcon } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import type { Tone } from "@/lib/tone"
import { toneChip, toneWash } from "@/lib/tone"
import { cn } from "@/lib/utils"

/**
 * One record in a card grid: projects, proof, legal pages and sections.
 * The title is the link so the footer can hold real buttons beside it.
 */
export function RecordCard({
  href,
  title,
  meta,
  icon: Icon,
  media,
  tone = "neutral",
  wash = true,
  chips,
  footer,
  className,
}: {
  href: string
  title: string
  meta?: ReactNode
  icon?: LucideIcon
  /** A real thumbnail, shown instead of the icon well. */
  media?: ReactNode
  tone?: Tone
  /** Set false for a quiet card without the state-tinted top wash. */
  wash?: boolean
  chips?: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl bg-card p-5 shadow-card transition-shadow duration-200 hover:shadow-raised",
        className,
      )}
    >
      {wash ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-linear-to-b to-transparent",
            toneWash[tone],
          )}
        />
      ) : null}

      <div className="relative flex items-start justify-between gap-3">
        {media ? (
          <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/5 ring-inset">
            {media}
          </span>
        ) : Icon ? (
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ring-foreground/5 ring-inset",
              toneChip[tone],
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        {chips ? <div className="flex flex-wrap justify-end gap-1.5">{chips}</div> : null}
      </div>

      <div className="relative min-w-0">
        <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.01em]">
          <Link
            href={href}
            className="rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <span className="line-clamp-2">{title}</span>
          </Link>
        </h3>
        {meta ? (
          <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-muted-foreground">{meta}</p>
        ) : null}
      </div>

      {footer ? (
        <div className="relative mt-auto flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
          {footer}
        </div>
      ) : null}
    </article>
  )
}
