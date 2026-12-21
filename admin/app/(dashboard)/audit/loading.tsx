import { LoadingHeader, LoadingPage, LoadingTable } from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

/** Mirrors the audit toolbar: a search field and four selects (actor, action, entity, date). */
export default function AuditLoading() {
  return (
    <LoadingPage label="Loading audit log…">
      <LoadingHeader
        title="Audit log"
        description="Twelve months of administrative actions. Metadata only: never message contents, note bodies or raw email addresses."
        action={false}
      />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Skeleton className="h-11 w-full max-w-sm flex-1 rounded-full" />
        <Skeleton className="h-11 w-44 rounded-full" />
        <Skeleton className="h-11 w-48 rounded-full" />
        <Skeleton className="h-11 w-48 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <LoadingTable columns={5} rows={8} />
    </LoadingPage>
  )
}
