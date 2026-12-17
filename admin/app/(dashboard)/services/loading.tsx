import {
  LoadingFilterPills,
  LoadingHeader,
  LoadingPage,
  LoadingTable,
} from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function ServicesLoading() {
  return (
    <LoadingPage label="Loading services…">
      <LoadingHeader
        title="Services"
        description="The capabilities the site offers, with the category each one belongs to."
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Skeleton className="h-11 w-full max-w-xs rounded-full" />
          <LoadingFilterPills labels={["All"]} />
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-16 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-4 w-24" />
      </div>
      <LoadingTable columns={6} rows={8} />
    </LoadingPage>
  )
}
