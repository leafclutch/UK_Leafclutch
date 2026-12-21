"use client"

import { Check, Search, SearchX, X } from "lucide-react"
import { useMemo, useState } from "react"
import { AnimatedList } from "@/components/shared/animated-list"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type PickerItem = {
  id: string
  title: string
  meta?: string
  /** Used to build the filter row. Items without a group are only searchable. */
  group?: string
}

type RecordPickerDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  items: readonly PickerItem[]
  selectedIds: readonly string[]
  onChoose: (id: string) => void
  mode?: "single" | "multiple"
  maxItems?: number
  searchPlaceholder?: string
  emptyMessage?: string
  noun?: string
}

/**
 * A searchable, filterable record picker shared by every field that points at
 * content owned by another screen. The list stays in a dialog so long record
 * sets never push the form down.
 */
export function RecordPickerDialog({ open, onOpenChange, ...body }: RecordPickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(88vh,46rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <PickerBody {...body} onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  )
}

function PickerBody({
  onOpenChange,
  title,
  description,
  items,
  selectedIds,
  onChoose,
  mode = "multiple",
  maxItems,
  searchPlaceholder = "Search by name",
  emptyMessage,
  noun = "record",
}: Omit<RecordPickerDialogProps, "open">) {
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState<string | null>(null)

  const selected = useMemo(() => new Set(selectedIds), [selectedIds])
  const limit = maxItems ?? items.length
  const atLimit = mode === "multiple" && selected.size >= limit
  const needle = query.trim().toLowerCase()

  const searched = useMemo(() => {
    if (!needle) return items

    return items.filter((item) => `${item.title} ${item.meta ?? ""}`.toLowerCase().includes(needle))
  }, [items, needle])

  const groups = useMemo(() => {
    const counts = new Map<string, number>()

    for (const item of searched) {
      if (!item.group) continue
      counts.set(item.group, (counts.get(item.group) ?? 0) + 1)
    }

    return [...counts.entries()].map(([label, count]) => ({ label, count }))
  }, [searched])

  const visible = useMemo(
    () => (group === null ? searched : searched.filter((item) => item.group === group)),
    [group, searched],
  )

  function reset() {
    setQuery("")
    setGroup(null)
  }

  function choose(id: string) {
    if (mode === "single") {
      onChoose(id)
      onOpenChange(false)
      return
    }

    if (!selected.has(id) && atLimit) return
    onChoose(id)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-4 border-b px-6 pt-6 pb-4">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            autoFocus
            type="search"
            value={query}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="pr-10 pl-11 [&::-webkit-search-cancel-button]:hidden"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {groups.length > 1 ? (
          <div role="group" aria-label="Filter by group" className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={group === null}
              onClick={() => setGroup(null)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                group === null
                  ? "border-transparent bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              All
              <span className="text-sm tabular-nums opacity-70">{searched.length}</span>
            </button>
            {groups.map((entry) => (
              <button
                key={entry.label}
                type="button"
                aria-pressed={group === entry.label}
                onClick={() => setGroup(entry.label)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  group === entry.label
                    ? "border-transparent bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {entry.label}
                <span className="text-sm tabular-nums opacity-70">{entry.count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <AnimatedList items={visible} getKey={(item) => item.id} className="flex flex-col gap-0.5">
          {(item) => {
            const isSelected = selected.has(item.id)
            const blocked = !isSelected && atLimit

            return (
              <button
                type="button"
                aria-pressed={isSelected}
                disabled={blocked}
                onClick={() => choose(item.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  isSelected ? "bg-muted/60" : "hover:bg-muted/50",
                  blocked && "cursor-not-allowed opacity-50",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background",
                  )}
                >
                  {isSelected ? <Check className="size-3" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{item.title}</span>
                  {item.meta ? (
                    <span className="block truncate text-sm text-muted-foreground">
                      {item.meta}
                    </span>
                  ) : null}
                </span>
              </button>
            )
          }}
        </AnimatedList>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <SearchX aria-hidden="true" className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-[15px] font-medium">No matching {noun}</p>
              <p className="text-sm text-pretty text-muted-foreground">
                {emptyMessage ?? "Try a different search or filter."}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={reset}>
              <X aria-hidden="true" className="size-4" />
              Clear search and filters
            </Button>
          </div>
        ) : null}
      </div>

      <DialogFooter className="shrink-0 flex-row items-center justify-between border-t bg-muted/30 px-6 py-4">
        <p className="text-sm text-muted-foreground tabular-nums">
          {mode === "multiple"
            ? `${selected.size} of ${limit} selected`
            : selected.size > 0
              ? "1 selected"
              : "Nothing selected yet"}
        </p>
        <div className="flex items-center gap-2">
          {mode === "single" ? (
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
          ) : (
            <Button type="button" onClick={() => onOpenChange(false)}>
              <Check aria-hidden="true" className="size-4" />
              Done
            </Button>
          )}
        </div>
      </DialogFooter>
    </div>
  )
}
