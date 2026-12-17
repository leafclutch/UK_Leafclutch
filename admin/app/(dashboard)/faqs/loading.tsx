import { LoadingFilterPills, LoadingHeader, LoadingPage } from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function FaqsLoading() {
  return (
    <LoadingPage label="Loading FAQs…">
      <LoadingHeader
        title="FAQs"
        description="The questions shown in the landing page FAQ section. Only published ones appear on the site."
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Skeleton className="h-11 w-full max-w-xs rounded-full" />
          <LoadingFilterPills labels={["All", "Draft", "In review", "Published"]} />
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="rounded-2xl bg-card p-4 shadow-card">
            <div className="flex items-start gap-3">
              <Skeleton className="mt-0.5 size-7 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <Skeleton className="h-4 w-2/5" />
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-6 w-20 rounded-full" />
                    <Skeleton className="h-9 w-24 rounded-full" />
                  </div>
                </div>
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-1.5 h-4 w-3/4" />
                <Skeleton className="mt-3 h-3.5 w-1/3" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </LoadingPage>
  )
}
