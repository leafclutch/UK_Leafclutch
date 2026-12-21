import { LoadingHeader, LoadingFilterTabs } from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

const listRows = [0, 1, 2, 3, 4]

/** Mirrors the dashboard bento so the tiles don't shift when data lands. */
export default function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-1 flex-col gap-8">
      <span className="sr-only">Loading dashboard…</span>

      <LoadingHeader
        title="Welcome"
        description="A summary of the site, and what needs attention today."
        action={false}
        meta={false}
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-6 lg:grid-cols-12 lg:gap-4">
        <section
          aria-label="Awaiting review"
          className="flex h-[440px] flex-col overflow-hidden rounded-2xl bg-card shadow-card md:col-span-6 lg:col-span-8 lg:h-[480px]"
        >
          <div className="flex flex-wrap items-start gap-x-3 gap-y-4 border-b border-border/70 px-5 py-4">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="mt-2 h-4 w-56 max-w-full" />
            </div>
            <LoadingFilterTabs labels={["All", "Draft", "In review"]} />
          </div>
          <div className="min-h-0 flex-1 divide-y divide-border/70 overflow-hidden">
            {listRows.map((row) => (
              <div key={row} className="flex items-center gap-4 px-5 py-5">
                <Skeleton className="h-5 w-2/5 max-w-64" />
                <Skeleton className="ml-auto hidden h-6 w-20 shrink-0 rounded-full sm:block" />
                <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Approvals expiring soon"
          className="flex min-h-[380px] flex-col overflow-hidden rounded-2xl bg-card shadow-card md:col-span-6 lg:col-span-4"
        >
          <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="mt-2 h-4 w-52 max-w-full" />
            </div>
            <Skeleton className="h-7 w-10 shrink-0 rounded-full" />
          </div>
          <div className="divide-y divide-border/70 p-2">
            {listRows.slice(0, 3).map((row) => (
              <div key={row} className="flex items-start justify-between gap-3 px-3 py-3">
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-4 w-40 max-w-full" />
                  <Skeleton className="mt-2 h-4 w-32 max-w-full" />
                </div>
                <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </section>

        {listRows.slice(0, 4).map((row) => (
          <div
            key={row}
            className="flex min-h-[150px] flex-col justify-center gap-3 rounded-2xl bg-card p-5 shadow-card md:col-span-3 lg:col-span-3"
          >
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-4 w-24 max-w-full" />
              <Skeleton className="size-8 shrink-0 rounded-lg" />
            </div>
            <div>
              <Skeleton className="h-10 w-20" />
              <Skeleton className="mt-2 h-4 w-32 max-w-full" />
            </div>
          </div>
        ))}

        {[0, 1].map((panel) => (
          <section
            key={panel}
            aria-label={panel === 0 ? "Content pipeline" : "Content by collection"}
            className="flex min-h-[220px] flex-col overflow-hidden rounded-2xl bg-card shadow-card md:col-span-6 lg:col-span-6"
          >
            <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4">
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-36 max-w-full" />
                <Skeleton className="mt-2 h-4 w-48 max-w-full" />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2 p-4">
              {listRows.slice(0, 4).map((row) => (
                <Skeleton key={row} className="h-16 rounded-xl" />
              ))}
            </div>
          </section>
        ))}

        {[0, 1, 2].map((panel) => (
          <section
            key={panel}
            aria-label="Summary"
            className="flex min-h-[200px] flex-col overflow-hidden rounded-2xl bg-card shadow-card md:col-span-6 lg:col-span-4"
          >
            <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4">
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-28 max-w-full" />
                <Skeleton className="mt-2 h-4 w-40 max-w-full" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 p-4">
              {[0, 1, 2].map((cell) => (
                <Skeleton key={cell} className="h-16 rounded-xl" />
              ))}
            </div>
          </section>
        ))}

        <section
          aria-label="Recently changed"
          className="flex min-h-[150px] flex-col overflow-hidden rounded-2xl bg-card shadow-card md:col-span-6 lg:col-span-12"
        >
          <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-36 max-w-full" />
              <Skeleton className="mt-2 h-4 w-48 max-w-full" />
            </div>
          </div>
          <div className="border-b border-border/70 bg-muted/30 px-5 py-3">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
          <div className="divide-y divide-border/70">
            {listRows.slice(0, 4).map((row) => (
              <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
                <Skeleton className="h-4 w-1/2 max-w-full" />
                <Skeleton className="h-4 w-16 shrink-0" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
