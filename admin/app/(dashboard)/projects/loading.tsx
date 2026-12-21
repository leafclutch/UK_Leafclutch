import {
  LoadingFilterPills,
  LoadingHeader,
  LoadingPage,
  LoadingProjectCards,
} from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function ProjectsLoading() {
  return (
    <LoadingPage label="Loading projects…">
      <LoadingHeader
        title="Projects"
        description="Case studies the site can show. A project needs an active client approval before it can be published."
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Skeleton className="h-11 w-full max-w-xs rounded-full" />
          <LoadingFilterPills labels={["All"]} />
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-16 rounded-full" />
          ))}
        </div>
      </div>
      <LoadingProjectCards />
    </LoadingPage>
  )
}
