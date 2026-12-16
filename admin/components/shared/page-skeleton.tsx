import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

/** Shared loading primitives: keep static chrome real, skeleton only the data regions. */
export function LoadingPage({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div role="status" aria-live="polite" className={cn("mx-auto flex w-full flex-col", className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function LoadingHeader({
  title,
  description,
  action = true,
  meta = true,
  badge = false,
}: {
  title: string
  description?: string
  action?: boolean
  meta?: boolean
  badge?: boolean
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
            {title}
          </h1>
          {badge ? <Skeleton className="h-7 w-20 rounded-full" /> : null}
        </div>
        {description ? (
          <p className="mt-2 max-w-[62ch] text-base text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {action ? <Skeleton className="h-11 w-32 rounded-full" /> : null}
        {meta ? <Skeleton className="h-4 w-20" /> : null}
      </div>
    </div>
  )
}

/** Horizontal pill tabs, matching `ViewTabs`. The first tab is shown active. */
export function LoadingTabs({ labels }: { labels: readonly string[] }) {
  return (
    <div className="flex w-max gap-0.5 rounded-full bg-card p-[5px] shadow-card">
      {labels.map((label, index) => (
        <span
          key={label}
          aria-hidden="true"
          className={cn(
            "relative flex h-10 items-center rounded-full px-[18px] text-sm font-medium whitespace-nowrap",
            index === 0 ? "text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {index === 0 ? (
            <span className="primary-depth absolute inset-0 rounded-full shadow-button" />
          ) : null}
          <span className="relative z-10">{label}</span>
        </span>
      ))}
    </div>
  )
}

/** Segmented filter tabs on a muted track, matching the dashboard review filter. */
export function LoadingFilterTabs({ labels }: { labels: readonly string[] }) {
  return (
    <div className="inline-flex w-full justify-between rounded-full bg-muted p-1 sm:w-fit sm:justify-start">
      {labels.map((label, index) => (
        <span
          key={label}
          aria-hidden="true"
          className={cn(
            "relative flex flex-1 items-center justify-center rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap sm:flex-none sm:px-4",
            index === 0 ? "text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {index === 0 ? (
            <span className="primary-depth absolute inset-0 rounded-full shadow-button" />
          ) : null}
          <span className="relative z-10">{label}</span>
        </span>
      ))}
    </div>
  )
}

/** Filter pills, matching `FilterPill`. The first pill is shown active. */
export function LoadingFilterPills({ labels }: { labels: readonly string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {labels.map((label, index) => (
        <span
          key={label}
          aria-hidden="true"
          className={cn(
            "relative rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap",
            index === 0 ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {index === 0 ? (
            <span className="absolute inset-0 rounded-full bg-card shadow-card" />
          ) : null}
          <span className="relative z-10">{label}</span>
        </span>
      ))}
    </div>
  )
}

/** Vertical tab rail, matching Settings and Page sections. The first tab is shown active. */
function LoadingTabRail({ labels }: { labels: readonly string[] }) {
  return (
    <div className="flex w-max gap-1 rounded-full bg-card p-1 shadow-card lg:w-full lg:flex-col lg:rounded-3xl lg:p-2">
      {labels.map((label, index) => (
        <span
          key={label}
          aria-hidden="true"
          className={cn(
            "relative rounded-full px-4 py-2.5 text-left text-sm font-medium whitespace-nowrap lg:w-full",
            index === 0 ? "text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {index === 0 ? (
            <span className="primary-depth absolute inset-0 rounded-full shadow-button" />
          ) : null}
          <span className="relative z-10">{label}</span>
        </span>
      ))}
    </div>
  )
}

export function LoadingTable({ columns, rows = 6 }: { columns: number; rows?: number }) {
  return (
    <div className="mt-6 overflow-hidden rounded-2xl bg-card shadow-card">
      <div className="flex items-center gap-6 border-b px-5 py-4">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-4 flex-1" />
        ))}
      </div>
      <div className="divide-y">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex items-center gap-6 px-5 py-5">
            {Array.from({ length: columns }).map((_, column) => (
              <Skeleton key={column} className={cn("h-4 flex-1", column === 0 && "max-w-48")} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function LoadingMediaCards({ count = 8 }: { count?: number }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-card">
          <Skeleton className="aspect-[16/10] w-full rounded-none" />
          <div className="flex flex-col gap-1.5 p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function LoadingProjectCards({ count = 6 }: { count?: number }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <article
          key={index}
          className="flex h-full flex-col gap-4 rounded-2xl bg-card p-5 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="flex flex-wrap justify-end gap-1.5">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </div>
          <div className="min-w-0">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="mt-1.5 h-4 w-full" />
            <Skeleton className="mt-1.5 h-4 w-1/2" />
          </div>
          <div className="mt-auto flex items-center gap-2 border-t border-border/70 pt-4">
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </article>
      ))}
    </div>
  )
}

export function LoadingForm({ groups = 3, className }: { groups?: number; className?: string }) {
  return (
    <div
      className={cn(
        "@container h-full rounded-2xl bg-card shadow-card lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden",
        className,
      )}
    >
      {Array.from({ length: groups }).map((_, group) => (
        <div
          key={group}
          className="grid gap-6 border-b px-6 py-7 last:border-b-0 @2xl:grid-cols-[220px_minmax(0,1fr)] @2xl:gap-10 @2xl:px-8"
        >
          <div className="@2xl:pt-1">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-3 w-40 max-w-full" />
          </div>
          <div className="grid min-w-0 gap-6">
            <div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-11 w-full rounded-full" />
            </div>
            <div>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-2 h-11 w-full rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Rail + detail layout used by FAQs, legal, proof, services and the project editor. */
export function LoadingCollection({
  title,
  description,
  views,
}: {
  title: string
  description: string
  views?: readonly string[]
}) {
  return (
    <LoadingPage label={`Loading ${title.toLowerCase()}…`}>
      <LoadingHeader title={title} description={description} />
      {views && views.length > 1 ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <LoadingTabs labels={views} />
          <Skeleton className="h-4 w-32" />
        </div>
      ) : null}
      <div className="mt-6 grid min-h-0 gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 flex-1 rounded-full" />
            <Skeleton className="size-11 shrink-0 rounded-full" />
          </div>
          <div className="mt-4 flex flex-col gap-1 rounded-3xl bg-card p-2 shadow-card">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-3 py-3">
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-5 w-14 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <LoadingForm groups={2} />
      </div>
    </LoadingPage>
  )
}

/** Record editor route: back link, state badge, actions and the version-history panel at wide widths. */
export function LoadingRecordEditor({
  title,
  description,
  groups = 3,
}: {
  title: string
  description: string
  groups?: number
}) {
  return (
    <LoadingPage
      label={`Loading ${title.toLowerCase()}…`}
      className="min-[1400px]:h-full min-[1400px]:min-h-0 min-[1400px]:overflow-hidden"
    >
      <Skeleton className="mb-4 h-4 w-32 rounded-full" />

      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] text-primary sm:text-4xl">
              {title}
            </h1>
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
          <p className="mt-2 max-w-[62ch] text-base text-pretty text-muted-foreground">
            {description}
          </p>
          <Skeleton className="mt-2 h-4 w-56 rounded-full" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-11 w-32 rounded-full" />
          <Skeleton className="h-11 w-32 rounded-full" />
          <Skeleton className="size-11 rounded-full" />
        </div>
      </div>

      <div className="mt-6 grid min-h-0 gap-6 min-[1400px]:min-h-0 min-[1400px]:flex-1 min-[1400px]:grid-cols-[300px_minmax(0,1fr)] min-[1400px]:items-stretch min-[1400px]:gap-8">
        <aside
          aria-label="Version history"
          className="hidden min-h-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card min-[1400px]:flex min-[1400px]:h-full"
        >
          <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4">
            <div className="min-w-0">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-2 h-4 w-24" />
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="size-9 rounded-full" />
            </div>
          </div>
          <div className="divide-y divide-border/60 px-3 pb-2">
            {Array.from({ length: 4 }).map((_, row) => (
              <div key={row} className="flex flex-col gap-1.5 px-2 py-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
            ))}
          </div>
        </aside>
        <LoadingForm groups={groups} />
      </div>
    </LoadingPage>
  )
}

/** Vertical tab rail + form used by Settings and Page sections. */
export function LoadingEditor({
  title,
  description,
  tabs,
}: {
  title: string
  description: string
  tabs: readonly string[]
}) {
  return (
    <LoadingPage
      label={`Loading ${title.toLowerCase()}…`}
      className="h-full min-h-0 lg:overflow-hidden"
    >
      <LoadingHeader title={title} description={description} badge />
      <div className="mt-8 grid min-h-0 gap-6 lg:flex-1 lg:grid-cols-[236px_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-24">
          <LoadingTabRail labels={tabs} />
        </div>
        <LoadingForm groups={3} />
      </div>
    </LoadingPage>
  )
}
