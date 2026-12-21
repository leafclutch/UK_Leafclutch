import {
  LoadingFilterPills,
  LoadingHeader,
  LoadingPage,
  LoadingTable,
} from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function ApprovalsLoading() {
  return (
    <LoadingPage label="Loading approvals…">
      <LoadingHeader
        title="Approvals"
        description="Written client approval to publish a project or a proof item. Publishing needs an active approval on the exact version."
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <LoadingFilterPills
          labels={["Needs approval", "Expiring soon", "Active", "Expired", "All"]}
        />
        <Skeleton className="h-4 w-24" />
      </div>
      <LoadingTable columns={7} rows={6} />
    </LoadingPage>
  )
}
