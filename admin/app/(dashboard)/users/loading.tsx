import {
  LoadingHeader,
  LoadingPage,
  LoadingTable,
  LoadingTabs,
} from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function UsersLoading() {
  return (
    <LoadingPage label="Loading users…">
      <LoadingHeader
        title="Users"
        description="Staff accounts, their access, and pending invitations."
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <LoadingTabs labels={["Staff", "Invites"]} />
        <Skeleton className="h-11 w-full max-w-xs rounded-full" />
      </div>
      <LoadingTable columns={6} rows={6} />
    </LoadingPage>
  )
}
