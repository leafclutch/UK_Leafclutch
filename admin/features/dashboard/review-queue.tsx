"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, ClipboardList, List } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { AnimatedList } from "@/components/shared/animated-list"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { BentoTile } from "@/features/dashboard/bento-tile"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { ReviewItem } from "@/lib/api/dashboard"
import { cn } from "@/lib/utils"

type FilterId = "all" | "draft" | "in_review"

const filters: { id: FilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "draft", label: "Drafts" },
  { id: "in_review", label: "In review" },
]

function matches(item: ReviewItem, filter: FilterId) {
  return filter === "all" || item.status === filter
}

/** The dashboard hero: everything waiting on a decision, filtered in place. */
export function ReviewQueue({
  items,
  total = items.length,
}: {
  items: ReviewItem[]
  /** Every non-published record; `items` is the newest 50. */
  total?: number
}) {
  const [filter, setFilter] = useState<FilterId>("all")
  const reduceMotion = useReducedMotion()
  const shouldReduceMotion = reduceMotion ?? false
  const visible = items.filter((item) => matches(item, filter))

  return (
    <BentoTile
      label={`Awaiting review: ${total} ${total === 1 ? "item" : "items"}`}
      icon={ClipboardList}
      tone="warning"
      title="Review queue"
      description={
        total > items.length
          ? `Drafts and submitted items. Showing the newest ${items.length} of ${total}.`
          : "Drafts and submitted items."
      }
      className="h-[440px] md:col-span-6 lg:col-span-8 lg:h-[480px]"
      bodyClassName="min-h-0 flex-1 overflow-y-auto"
      action={
        <div
          role="group"
          aria-label="Filter review items"
          className="inline-flex w-full justify-between rounded-full bg-muted p-1 @lg:w-fit @lg:justify-start"
        >
          {filters.map((entry) => {
            const selected = filter === entry.id
            const count = items.filter((item) => matches(item, entry.id)).length

            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(entry.id)}
                className={cn(
                  "relative flex flex-1 items-center justify-center rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors @lg:flex-none @lg:px-4",
                  selected
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {selected ? (
                  <motion.span
                    aria-hidden="true"
                    layoutId="review-filter-pill"
                    className="primary-depth absolute inset-0 rounded-full shadow-button"
                    transition={
                      reduceMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.22 }
                    }
                  />
                ) : null}
                <span className="relative z-10">
                  {entry.label}
                  <span
                    className={cn(
                      "ml-2 text-sm tabular-nums",
                      selected ? "text-primary-foreground/75" : "text-muted-foreground/80",
                    )}
                  >
                    {count}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      }
    >
      <p className="sr-only" aria-live="polite">
        {visible.length} {visible.length === 1 ? "item" : "items"} shown.
      </p>

      {items.length === 0 ? (
        <EmptyState
          compact
          icon={ClipboardList}
          tone="warning"
          title="Nothing to review"
          description="Drafts and submitted items will queue here for a decision."
          className="m-4"
        />
      ) : (
        <>
          <div className="hidden @xl:block">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur-sm">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Item</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden @3xl:table-cell">Section</TableHead>
                  <TableHead className="text-right">Updated</TableHead>
                  <TableHead className="pr-5 text-right">
                    <span className="sr-only">Action</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence initial={false} mode="popLayout">
                  {visible.map((item) => (
                    <motion.tr
                      key={item.id}
                      layout={!shouldReduceMotion}
                      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -4 }}
                      transition={{
                        duration: shouldReduceMotion ? 0.1 : 0.16,
                        ease: shouldReduceMotion ? "easeOut" : [0.16, 1, 0.3, 1],
                      }}
                      className="border-b border-border/50 transition-colors hover:bg-muted/40"
                    >
                      <TableCell className="pl-5 font-medium">
                        <Link
                          href={item.href}
                          className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          {item.title}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground @3xl:table-cell">
                        {item.section}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                        {item.updated}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Link
                          href={item.href}
                          className={cn(
                            buttonVariants({ variant: "ghost", size: "sm" }),
                            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
                          )}
                        >
                          Open
                          <ArrowRight aria-hidden="true" className="size-4" />
                        </Link>
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
            {visible.length === 0 ? (
              <div className="px-5 py-12 text-center text-muted-foreground">
                <p>Nothing in this view.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setFilter("all")}
                >
                  <List aria-hidden="true" className="size-4" />
                  Show all items
                </Button>
              </div>
            ) : null}
          </div>

          <div className="@xl:hidden">
            <AnimatedList
              items={visible}
              getKey={(item) => item.id}
              itemClassName="border-b border-border/50 px-5 py-4 last:border-b-0"
            >
              {(item) => (
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <Link
                      href={item.href}
                      className="rounded-sm text-[15px] font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {item.title}
                    </Link>
                    <StatusBadge status={item.status} className="shrink-0" />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.section} · {item.updated}
                  </p>
                </div>
              )}
            </AnimatedList>
            {visible.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-muted-foreground">
                <p>Nothing in this view.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setFilter("all")}
                >
                  <List aria-hidden="true" className="size-4" />
                  Show all items
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </BentoTile>
  )
}
