"use client"

import { ArrowLeft, GitCompareArrows, Loader2, X } from "lucide-react"
import { useRef, useState } from "react"

import { InlineAlert } from "@/components/shared/inline-alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { diffFieldState, FieldGroupForm } from "@/features/content/field-group-form"
import { loadContentVersion } from "@/lib/actions/content"
import type { Collection, ContentVersion, ContentVersionSummary } from "@/lib/api/types"
import { asFormValues, getFieldValue } from "@/lib/forms"
import { formatDateTime } from "@/lib/time"
import type { FieldGroup } from "@/lib/types/fields"
import type { FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

/** Loads the clicked version and the one before it, for the diff highlights. */
export function useVersionSnapshot({
  collection,
  recordId,
  versions,
}: {
  collection: Collection
  recordId: string | null | undefined
  versions: ContentVersionSummary[]
}) {
  const [version, setVersion] = useState<ContentVersion | null>(null)
  const [previous, setPrevious] = useState<ContentVersion | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestRef = useRef(0)

  async function open(versionId: string) {
    if (!recordId) return
    const request = ++requestRef.current

    setVersion(null)
    setPrevious(null)
    setError(null)
    setLoading(true)

    const summary = versions.find((entry) => entry.id === versionId)
    const previousSummary = versions
      .filter((entry) => summary && entry.version_number < summary.version_number)
      .sort((left, right) => right.version_number - left.version_number)[0]

    const [result, previousResult] = await Promise.all([
      loadContentVersion({ collection, id: recordId, versionId }),
      previousSummary
        ? loadContentVersion({ collection, id: recordId, versionId: previousSummary.id })
        : Promise.resolve(null),
    ])

    // The dialog was closed or another version was opened while this was loading.
    if (requestRef.current !== request) return

    setLoading(false)

    if (!result.ok) {
      setError(result.message)
      return
    }

    setVersion(result.data)
    setPrevious(previousResult?.ok ? previousResult.data : null)
  }

  function close() {
    requestRef.current += 1
    setVersion(null)
    setPrevious(null)
    setError(null)
    setLoading(false)
  }

  return { version, previous, loading, error, open, close }
}

export type VersionSnapshotTab = {
  id: string
  title: string
  groups: readonly FieldGroup[]
}

function changedFieldCount(
  groups: readonly FieldGroup[],
  values: FormValues,
  previousValues: FormValues,
): number {
  return groups.reduce(
    (count, group) =>
      count +
      group.fields.filter(
        (field) =>
          diffFieldState(
            getFieldValue(values, field.name),
            getFieldValue(previousValues, field.name),
          ) !== null,
      ).length,
    0,
  )
}

function StatusPill({ tone, children }: { tone: "success" | "violet"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        tone === "success" && "bg-success/10 text-success ring-success/20",
        tone === "violet" && "bg-violet/10 text-violet ring-violet/20",
      )}
    >
      {children}
    </span>
  )
}

function EmptyChanges({ tabTitle }: { tabTitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-16 text-center">
      <span className="text-sm font-medium text-foreground">
        {tabTitle ? `No changes in ${tabTitle}` : "No changes from the previous version"}
      </span>
      <span className="text-sm text-muted-foreground">
        Everything matches the previous version.
      </span>
    </div>
  )
}

export function VersionSnapshotDialog({
  version,
  previous,
  loading,
  error,
  groups = [],
  tabs,
  values = defaultValues,
  idPrefix,
  onClose,
  onBack,
  embedded = false,
  publishedVersionId = null,
  draftVersionId = null,
}: {
  version: ContentVersion | null
  previous: ContentVersion | null
  loading: boolean
  error: string | null
  groups?: readonly FieldGroup[]
  tabs?: readonly VersionSnapshotTab[]
  values?: (version: ContentVersion) => FormValues
  idPrefix: string
  onClose: () => void
  onBack: () => void
  embedded?: boolean
  publishedVersionId?: string | null
  draftVersionId?: string | null
}) {
  const [choices, setChoices] = useState<{
    versionId: string | null
    tabId: string | null
    changesOnly: boolean
  } | null>(null)
  const activeChoices = choices?.versionId === (version?.id ?? null) ? choices : null
  const selectedTabId = activeChoices?.tabId ?? null
  const changesOnly = activeChoices?.changesOnly ?? false

  function selectTab(tabId: string) {
    setChoices({ versionId: version?.id ?? null, tabId, changesOnly })
  }

  function toggleChangesOnly() {
    setChoices({
      versionId: version?.id ?? null,
      tabId: selectedTabId,
      changesOnly: !changesOnly,
    })
  }

  const currentValues = version ? values(version) : null
  const previousValues = previous ? values(previous) : null
  const paneTabs = tabs && tabs.length > 0 ? tabs : null
  const tabRows = paneTabs?.map((tab) => ({
    ...tab,
    changed:
      currentValues && previousValues
        ? changedFieldCount(tab.groups, currentValues, previousValues)
        : 0,
  }))
  const defaultTabId = tabRows?.find((tab) => tab.changed > 0)?.id ?? tabRows?.[0]?.id ?? null
  const activeTab =
    tabRows?.find((tab) => tab.id === selectedTabId) ??
    tabRows?.find((tab) => tab.id === defaultTabId) ??
    tabRows?.[0] ??
    null
  const paneGroups = paneTabs ? (activeTab?.groups ?? []) : groups
  const visibleGroups =
    changesOnly && currentValues && previousValues
      ? paneGroups
          .map((group) => ({
            ...group,
            fields: group.fields.filter(
              (field) =>
                diffFieldState(
                  getFieldValue(currentValues, field.name),
                  getFieldValue(previousValues, field.name),
                ) !== null,
            ),
          }))
          .filter((group) => group.fields.length > 0)
      : paneGroups
  const isLive = Boolean(version && publishedVersionId && version.id === publishedVersionId)
  const isDraft = Boolean(version && !isLive && draftVersionId && version.id === draftVersionId)
  const emptyChanges = changesOnly && previousValues && visibleGroups.length === 0
  const showDiffBar = Boolean(version && previousValues)

  return (
    <Dialog
      open={loading || version !== null || error !== null}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        className={cn(
          "flex h-[min(90vh,44rem)] flex-col gap-0 overflow-hidden p-0",
          paneTabs ? "max-w-5xl" : "max-w-3xl",
        )}
      >
        {/* Header */}
        <DialogHeader className="shrink-0 space-y-2 border-b border-border/60 bg-muted/30 px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
                <span className="truncate">
                  {version ? `Version ${version.version_number}` : "Version snapshot"}
                </span>
                {isLive ? <StatusPill tone="success">Published</StatusPill> : null}
                {isDraft ? <StatusPill tone="violet">Draft</StatusPill> : null}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {version
                  ? `${version.created_by?.name ?? "Unknown"} · ${formatDateTime(version.created_at)} · Read-only`
                  : "Read-only snapshot of the saved version."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Diff toolbar */}
        {showDiffBar ? (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-card px-6 py-2.5">
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                Added or changed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
                Removed
              </span>
            </div>
            <Button
              type="button"
              variant={changesOnly ? "default" : "outline"}
              size="xs"
              aria-pressed={changesOnly}
              onClick={toggleChangesOnly}
              className="gap-1.5"
            >
              <GitCompareArrows aria-hidden="true" className="size-3.5" />
              Changes only
            </Button>
          </div>
        ) : null}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Loading snapshot…
            </div>
          ) : error ? (
            <div className="p-6">
              <InlineAlert>{error}</InlineAlert>
            </div>
          ) : version && currentValues ? (
            paneTabs && activeTab ? (
              <div className="flex h-full min-h-0 flex-col lg:flex-row">
                {/* Tab rail */}
                <div
                  role="tablist"
                  aria-label="Version sections"
                  className="flex shrink-0 gap-1 overflow-x-auto border-b border-border/60 bg-muted/20 p-2 lg:w-56 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-3"
                >
                  {tabRows?.map((tab) => {
                    const selected = activeTab.id === tab.id

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => selectTab(tab.id)}
                        className={cn(
                          "group relative flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:w-full",
                          selected
                            ? "bg-card text-foreground shadow-sm ring-1 ring-border/60"
                            : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                        )}
                      >
                        <span className="truncate">{tab.title}</span>
                        {tab.changed > 0 ? (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                              selected
                                ? "bg-warning/15 text-warning"
                                : "bg-warning/10 text-warning/80",
                            )}
                          >
                            {tab.changed}
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>

                {/* Tab panel — independently scrollable */}
                <div
                  role="tabpanel"
                  aria-label={activeTab.title}
                  className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-6"
                >
                  {emptyChanges ? (
                    <EmptyChanges tabTitle={activeTab.title} />
                  ) : (
                    <fieldset disabled className="min-w-0">
                      <FieldGroupForm
                        groups={visibleGroups}
                        values={currentValues}
                        previousValues={previousValues ?? undefined}
                        idPrefix={`${idPrefix}-${version.version_number}`}
                        onChange={() => {}}
                        embedded={embedded}
                      />
                    </fieldset>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full min-h-0 overflow-y-auto overscroll-contain p-6">
                {emptyChanges ? (
                  <EmptyChanges />
                ) : (
                  <fieldset disabled className="min-w-0">
                    <FieldGroupForm
                      groups={visibleGroups}
                      values={currentValues}
                      previousValues={previousValues ?? undefined}
                      idPrefix={`${idPrefix}-${version.version_number}`}
                      onChange={() => {}}
                      embedded={embedded}
                    />
                  </fieldset>
                )}
              </div>
            )
          ) : null}
        </div>

        {/* Footer */}
        <DialogFooter className="shrink-0 flex-row items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-6 py-3 sm:justify-between">
          <Button type="button" variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="gap-1.5">
            <X aria-hidden="true" className="size-4" />
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function defaultValues(version: ContentVersion): FormValues {
  return asFormValues(version.data)
}
