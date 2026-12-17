import { LoadingHeader, LoadingMediaCards, LoadingPage } from "@/components/shared/page-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

/** Mirrors the media toolbar: a search field and two selects. */
export default function MediaLoading() {
  return (
    <LoadingPage label="Loading media…">
      <LoadingHeader
        title="Media library"
        description="Every image and document the site can use, and who uploaded it."
      />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Skeleton className="h-11 w-full max-w-xs rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <LoadingMediaCards />
    </LoadingPage>
  )
}
