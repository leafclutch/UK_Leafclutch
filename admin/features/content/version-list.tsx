"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Eye, History, Loader2, RotateCcw } from "lucide-react"

import { InlineAlert } from "@/components/shared/inline-alert"
import { Button } from "@/components/ui/button"
import type { ContentVersionSummary } from "@/lib/api/types"
import { formatDateTime } from "@/lib/time"
import { cn } from "@/lib/utils"

/** The saved versions of one record, newest first. Shared by the panel and the dialog. */
export function VersionList({
  versions,
  loading,
  error,
  publishedVersionId,
  draftVersionId,
  canRestore,
  pending,
  onRestore,
  onView,
  reduceMotion,
}: {
  versions: ContentVersionSummary[]
  loading: boolean
  error: string | null
  publishedVersionId: string | null
  draftVersionId: string | null
  canRestore: boolean
  pending: boolean
  onRestore: (versionId: string) => void
  onView: (versionId: string) => void
  reduceMotion: boolean | null
}) {
  const shouldReduce = reduceMotion ?? false
  const publishedVersionNumber =
    versions.find((version) => version.id === publishedVersionId)?.version_number ?? null
  const hasRestorableVersion =
    publishedVersionNumber !== null &&
    versions.some((version) => version.version_number < publishedVersionNumber)

  if (loading) {
    return (
      <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        Loading versions…
      </p>
    )
  }

  if (error) {
    return <InlineAlert>{error}</InlineAlert>
  }

  if (versions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <History aria-hidden="true" className="size-4" />
        </span>
        <p className="text-sm font-medium">No saved versions yet</p>
        <p className="text-sm text-pretty text-muted-foreground">
          Saving a draft creates the first version.
        </p>
      </div>
    )
  }

  return (
    <>
      {canRestore && publishedVersionNumber === null ? (
        <p className="mb-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-pretty text-muted-foreground">
          Publish this record once before you can restore an earlier version.
        </p>
      ) : canRestore && !hasRestorableVersion ? (
        <p className="mb-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-pretty text-muted-foreground">
          Only versions older than the published version can be restored.
        </p>
      ) : null}
      <ol className="relative flex flex-col">
        <span aria-hidden="true" className="absolute top-4 bottom-4 left-[9px] w-px bg-border" />
        <AnimatePresence initial={false}>
          {versions.map((version) => {
            const isLive = version.id === publishedVersionId
            // The version the editor is editing — after a restore this is the
            // newer copy made from the restored version.
            const isDraft = !isLive && version.id === draftVersionId
            // The API only rolls back to a version older than the live one, and
            // only once the record has been published at all.
            const canRestoreThis =
              canRestore &&
              publishedVersionNumber !== null &&
              version.version_number < publishedVersionNumber

            return (
              <motion.li
                key={version.id}
                layout={!shouldReduce}
                initial={shouldReduce ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduce ? undefined : { opacity: 0, x: -4 }}
                transition={{
                  duration: shouldReduce ? 0 : 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative flex items-start gap-3 rounded-lg py-2.5 pr-2 pl-8 transition-colors hover:bg-muted/50"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-[15px] left-[4px] size-2.5 rounded-full ring-4 ring-card",
                    isLive ? "bg-success" : "bg-muted-foreground/30",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">Version {version.version_number}</p>
                    {isLive ? (
                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                        Published
                      </span>
                    ) : null}
                    {isDraft ? (
                      <span className="rounded-full bg-violet/10 px-2 py-0.5 text-xs font-medium text-violet">
                        Draft
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {version.created_by?.name ?? "Unknown"} · {formatDateTime(version.created_at)}
                  </p>
                </div>
                {canRestoreThis ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={pending}
                    onClick={() => onRestore(version.id)}
                  >
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                    Restore
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`View version ${version.version_number}`}
                  title="View snapshot"
                  onClick={() => onView(version.id)}
                >
                  <Eye aria-hidden="true" className="size-4" />
                </Button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
    </>
  )
}
