import { ArrowUpRight, FolderKanban } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { BentoTile } from "@/features/dashboard/bento-tile"
import { meterFill } from "@/features/dashboard/meter"
import type { SectionCount } from "@/lib/api/dashboard"
import type { Tone } from "@/lib/tone"
import { cn } from "@/lib/utils"

/** One tone per section keeps the group colours stable wherever they appear. */
const SECTION_TONES: Record<string, Tone> = {
  sections: "info",
  services: "violet",
  projects: "success",
  proof: "warning",
  faqs: "neutral",
  legal: "neutral",
}

const DOTS: Record<Tone, string> = {
  neutral: "bg-muted-foreground/40",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  violet: "bg-violet",
}

/**
 * Every content section as a column, measured against the largest section and
 * coloured by the same tone the lists use. The share waiting on a decision is
 * marked in amber at the foot of each column.
 */
export function SectionSummary({ sections }: { sections: SectionCount[] }) {
  const longest = Math.max(1, ...sections.map((section) => section.total))

  return (
    <BentoTile
      label="Content by collection"
      icon={FolderKanban}
      tone="neutral"
      title="Content by collection"
      description="Everything on the site, grouped by collection."
      className="md:col-span-6 lg:col-span-6"
      bodyClassName="flex flex-col p-4 pt-2"
      action={
        <Link
          href="/sections"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          Page sections
          <ArrowUpRight aria-hidden="true" />
        </Link>
      }
    >
      <ul className="flex flex-1 items-stretch gap-2">
        {sections.map((section) => {
          const tone = SECTION_TONES[section.id] ?? "neutral"
          const filled = section.total === 0 ? 0 : Math.max(6, (section.total / longest) * 100)
          const toReview = section.total === 0 ? 0 : (section.toReview / longest) * 100

          return (
            <li key={section.id} className="flex min-w-0 flex-1 flex-col">
              <Link
                href={section.href}
                className="group/column flex h-full flex-col justify-end rounded-lg px-1 pt-2 pb-1 transition-colors duration-200 outline-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <span className="relative flex h-[120px] items-end">
                  <span
                    aria-hidden="true"
                    data-slot="section-bar"
                    className="relative block w-full overflow-hidden rounded-lg bg-muted/70 ring-1 ring-border/40 ring-inset"
                    style={{ height: `${filled}%` }}
                  >
                    <span
                      data-slot="section-bar-total"
                      className={cn(
                        "absolute inset-x-0 bottom-0 block h-full rounded-lg",
                        meterFill[tone],
                      )}
                    />
                    {toReview > 0 ? (
                      <span
                        data-slot="section-bar-review"
                        className={cn(
                          "absolute inset-x-0 bottom-0 block rounded-lg ring-1 ring-background ring-inset",
                          meterFill.warning,
                        )}
                        style={{ height: `${(toReview / filled) * 100}%` }}
                      />
                    ) : null}
                  </span>
                </span>

                <span className="mt-2 flex min-w-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 shrink-0 rounded-full", DOTS[tone])}
                  />
                  <span className="truncate text-xs font-medium">{section.label}</span>
                </span>

                <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs tabular-nums">
                  <span className="font-semibold">{section.total}</span>
                  {section.toReview > 0 ? (
                    <span className="text-warning">{section.toReview} to review</span>
                  ) : null}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </BentoTile>
  )
}
