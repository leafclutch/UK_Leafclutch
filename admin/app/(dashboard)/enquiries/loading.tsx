import { LoadingHeader, LoadingPage } from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

const COLUMNS = [0, 1, 2]
const CARDS = [0, 1]

/** Mirrors the three-column enquiry board, not a table. */
export default function EnquiriesLoading() {
  return (
    <LoadingPage label="Loading enquiries…">
      <LoadingHeader
        title="Enquiries"
        description="Messages from the public site. Drag a card to change its status, or open it to reply."
        meta={false}
      />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Skeleton className="h-11 w-full max-w-xs rounded-full" />
        <Skeleton className="h-11 w-[240px] rounded-full" />
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => (
          <div key={column} className="flex flex-col gap-3 rounded-3xl bg-muted/30 p-3">
            <div className="flex items-center justify-between px-1 py-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-8 rounded-full" />
            </div>
            {CARDS.map((card) => (
              <div key={card} className="rounded-2xl bg-card p-4 shadow-card">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-2 h-4 w-1/2" />
                <Skeleton className="mt-3 h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </LoadingPage>
  )
}
