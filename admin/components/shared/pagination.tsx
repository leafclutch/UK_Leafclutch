"use client"

import { Button } from "@/components/ui/button"

/**
 * The paged-list footer shared by the collection screens: a "Showing x-y of z"
 * count and Previous / Page n of m / Next controls. Renders nothing when the
 * list fits on one page.
 */
export function Pagination({
  pageStart,
  shown,
  total,
  pageIndex,
  pageCount,
  onPageChange,
}: {
  /** Index of the first row on this page (0-based). */
  pageStart: number
  /** Rows on this page. */
  shown: number
  /** Rows across every page, after search and filters. */
  total: number
  pageIndex: number
  pageCount: number
  onPageChange: (page: number) => void
}) {
  if (pageCount <= 1) return null

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
      <p className="text-sm text-muted-foreground tabular-nums">
        Showing {pageStart + 1}–{pageStart + shown} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pageIndex === 0}
          onClick={() => onPageChange(pageIndex - 1)}
        >
          Previous
        </Button>
        <span className="text-sm text-muted-foreground tabular-nums">
          Page {pageIndex + 1} of {pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pageIndex >= pageCount - 1}
          onClick={() => onPageChange(pageIndex + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
