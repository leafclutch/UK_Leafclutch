"use client"

import { LayoutGroup, motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { Save, Undo2 } from "lucide-react"
import { useRef, useState, type KeyboardEvent } from "react"
import { FieldGroupForm } from "@/features/content/field-group-form"
import { VersionList } from "@/features/content/version-list"
import { useActionToast } from "@/hooks/use-action-toast"
import { useInReviewEdit } from "@/hooks/use-in-review-edit"
import { useMediaQuery } from "@/hooks/use-media-query"
import {
  loadContentVersion,
  loadContentVersions,
  rollbackContentRecord,
  saveContentDraft,
} from "@/lib/actions/content"
import type { LoadedSection, SectionMeta } from "@/lib/api/content"
import type { ContentVersion, ContentVersionSummary } from "@/lib/api/types"
import {
  CONTENT_STATE_TONES,
  contentState,
  contentStateLabel,
  type ContentState,
} from "@/lib/content-state"
import { cloneValues, isSameValues, asFormValues } from "@/lib/forms"
import { formatDateTime } from "@/lib/time"
import { SECTION_KEYS, type SectionKey } from "@/lib/types/content"
import { SECTION_DEFINITIONS } from "@/config/section-fields"
import type { FormValue, FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"
import { useSession } from "@/components/providers/session-provider"
import { InlineAlert } from "@/components/shared/inline-alert"
import { InReviewEditDialog } from "@/components/shared/in-review-edit-dialog"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { TabIndicator } from "@/components/shared/tab-indicator"
import { PageHeader } from "@/components/shared/page-header"
import { RevisionHistoryButton } from "@/components/shared/revision-line"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

function initialValues(
  sections: Record<SectionKey, LoadedSection>,
): Record<SectionKey, FormValues> {
  return Object.fromEntries(
    SECTION_KEYS.map((key) => [key, cloneValues(sections[key]?.values ?? {})]),
  ) as Record<SectionKey, FormValues>
}

/** A section version's wire data wraps the payload; the form wants the payload. */
function versionValues(version: ContentVersion): FormValues {
  return asFormValues((version.data as { payload?: FormValue }).payload)
}

export function SectionsEditor({ sections }: { sections: Record<SectionKey, LoadedSection> }) {
  const [active, setActive] = useState<SectionKey>("hero")
  const [values, setValues] = useState<Record<SectionKey, FormValues>>(() =>
    initialValues(sections),
  )
  const [saved, setSaved] = useState<Record<SectionKey, FormValues>>(() => initialValues(sections))
  const [meta, setMeta] = useState<Record<SectionKey, SectionMeta>>(
    () =>
      Object.fromEntries(
        SECTION_KEYS.map((key) => [
          key,
          sections[key]?.meta ?? {
            status: "draft" as ContentState,
            revision: 0,
            updatedBy: "Unknown",
            updatedAt: "",
          },
        ]),
      ) as Record<SectionKey, SectionMeta>,
  )
  const [pending, setPending] = useState(false)
  const inReviewEdit = useInReviewEdit()
  const { trackResult } = useActionToast()
  const { role } = useSession()
  const isAdmin = role === "admin"
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyVersions, setHistoryVersions] = useState<ContentVersionSummary[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [snapshotVersion, setSnapshotVersion] = useState<ContentVersion | null>(null)
  const [snapshotPrevious, setSnapshotPrevious] = useState<ContentVersion | null>(null)
  const [snapshotLoading, setSnapshotLoading] = useState(false)
  const [snapshotError, setSnapshotError] = useState<string | null>(null)
  const [versions, setVersions] = useState<Record<SectionKey, string | null>>(
    () =>
      Object.fromEntries(
        SECTION_KEYS.map((key) => [key, sections[key]?.record.draft_version_id ?? null]),
      ) as Record<SectionKey, string | null>,
  )
  const tabRefs = useRef(new Map<SectionKey, HTMLButtonElement>())
  const reduceMotion = useReducedMotion()
  const verticalTabs = useMediaQuery("(min-width: 1024px)")

  const dirty: Record<SectionKey, boolean> = {
    hero: !isSameValues(values.hero, saved.hero),
    proof: !isSameValues(values.proof, saved.proof),
    services: !isSameValues(values.services, saved.services),
    "not-sure": !isSameValues(values["not-sure"], saved["not-sure"]),
    work: !isSameValues(values.work, saved.work),
    process: !isSameValues(values.process, saved.process),
    about: !isSameValues(values.about, saved.about),
    testimonials: !isSameValues(values.testimonials, saved.testimonials),
    faqs: !isSameValues(values.faqs, saved.faqs),
    contact: !isSameValues(values.contact, saved.contact),
  }
  const hasDirty = SECTION_KEYS.some((key) => dirty[key])

  async function saveSection(key: SectionKey): Promise<boolean> {
    const section = sections[key]
    if (!section || pending) return false

    setPending(true)

    const result = await trackResult(
      saveContentDraft({
        collection: "page-sections",
        id: section.record.id,
        data: { collection: "page-sections", payload: cloneValues(values[key]) },
        expectedVersionId: versions[key],
        path: "/sections",
        record: section.record,
      }),
      {
        pending: `Saving ${SECTION_DEFINITIONS[key].title} section…`,
        success: `${SECTION_DEFINITIONS[key].title} section saved`,
      },
    )

    setPending(false)

    if (!result.ok) return false

    inReviewEdit.reset()
    const record = result.data
    const createdVersion = record.draft_version_id !== versions[key]

    setVersions((current) => ({ ...current, [key]: record.draft_version_id }))
    setSaved((current) => ({ ...current, [key]: cloneValues(values[key]) }))
    setMeta((current) => ({
      ...current,
      [key]: {
        status: contentState(record),
        revision: createdVersion ? current[key].revision + 1 : current[key].revision,
        updatedBy: record.updatedBy,
        updatedAt: record.updatedAt,
      },
    }))

    return true
  }

  function discardSection(key: SectionKey) {
    setValues((current) => ({ ...current, [key]: cloneValues(saved[key]) }))
  }

  /** Persist every dirty section, for the unsaved-changes guard. */
  async function saveAll(): Promise<boolean> {
    for (const key of SECTION_KEYS) {
      if (!dirty[key]) continue
      if (!(await saveSection(key))) return false
    }

    return true
  }

  async function openHistory() {
    const section = sections[active]
    if (!section) return

    setHistoryOpen(true)
    setHistoryLoading(true)
    setHistoryError(null)

    const result = await loadContentVersions({
      collection: "page-sections",
      id: section.record.id,
    })

    setHistoryLoading(false)

    if (!result.ok) {
      setHistoryVersions([])
      setHistoryError(result.message)
      return
    }

    setHistoryVersions(result.data)
  }

  async function openVersion(versionId: string) {
    const section = sections[active]
    if (!section) return

    setHistoryOpen(false)
    setSnapshotVersion(null)
    setSnapshotPrevious(null)
    setSnapshotError(null)
    setSnapshotLoading(true)

    const summary = historyVersions.find((version) => version.id === versionId)
    const previousSummary = historyVersions
      .filter((version) => summary && version.version_number < summary.version_number)
      .sort((left, right) => right.version_number - left.version_number)[0]

    const [result, previousResult] = await Promise.all([
      loadContentVersion({ collection: "page-sections", id: section.record.id, versionId }),
      previousSummary
        ? loadContentVersion({
            collection: "page-sections",
            id: section.record.id,
            versionId: previousSummary.id,
          })
        : Promise.resolve(null),
    ])

    setSnapshotLoading(false)

    if (!result.ok) {
      setSnapshotError(result.message)
      return
    }

    setSnapshotVersion(result.data)
    setSnapshotPrevious(previousResult?.ok ? previousResult.data : null)
  }

  function closeVersion() {
    setSnapshotVersion(null)
    setSnapshotPrevious(null)
    setSnapshotError(null)
    setSnapshotLoading(false)
  }

  function backFromVersion() {
    closeVersion()
    setHistoryOpen(true)
  }

  async function restore(versionId: string) {
    const section = sections[active]
    if (!section || pending) return

    const key = active
    setPending(true)

    const result = await trackResult(
      rollbackContentRecord({
        collection: "page-sections",
        id: section.record.id,
        versionId,
        path: "/sections",
      }),
      {
        pending: `Restoring ${SECTION_DEFINITIONS[key].title} version…`,
        success: `${SECTION_DEFINITIONS[key].title} version restored`,
      },
    )

    setPending(false)

    if (!result.ok) return

    inReviewEdit.reset()
    const { record } = result.data
    const nextValues = asFormValues((result.data.values as { payload?: FormValue }).payload)

    setVersions((current) => ({ ...current, [key]: record.draft_version_id }))
    setValues((current) => ({ ...current, [key]: nextValues }))
    setSaved((current) => ({ ...current, [key]: cloneValues(nextValues) }))
    setMeta((current) => ({
      ...current,
      [key]: {
        ...current[key],
        status: contentState(record),
        updatedBy: record.updatedBy,
        updatedAt: record.updatedAt,
      },
    }))
    setHistoryOpen(false)
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, key: SectionKey) {
    const index = SECTION_KEYS.indexOf(key)
    const forwardKey = verticalTabs ? "ArrowDown" : "ArrowRight"
    const backwardKey = verticalTabs ? "ArrowUp" : "ArrowLeft"
    let nextIndex: number | null = null

    if (event.key === forwardKey) {
      nextIndex = (index + 1) % SECTION_KEYS.length
    } else if (event.key === backwardKey) {
      nextIndex = (index - 1 + SECTION_KEYS.length) % SECTION_KEYS.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = SECTION_KEYS.length - 1
    } else {
      return
    }

    event.preventDefault()
    const nextKey = SECTION_KEYS[nextIndex]
    setActive(nextKey)
    tabRefs.current.get(nextKey)?.focus()
  }

  const activeDefinition = SECTION_DEFINITIONS[active]
  const activeMeta = meta[active]

  return (
    <div className="mx-auto flex h-full min-h-0 w-full flex-col lg:overflow-hidden">
      <PageHeader
        title={activeDefinition.title}
        description={activeDefinition.description}
        badge={contentStateLabel(activeMeta.status)}
        badgeTone={CONTENT_STATE_TONES[activeMeta.status]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty[active] || pending}
              onClick={() => discardSection(active)}
            >
              <Undo2 aria-hidden="true" className="size-4" />
              Discard
            </Button>
            <Button
              type="button"
              data-save-primary=""
              aria-keyshortcuts="Control+S Meta+S"
              disabled={!dirty[active] || pending}
              onClick={() => saveSection(active)}
            >
              <Save aria-hidden="true" className="size-4" />
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        }
        footer={
          <RevisionHistoryButton
            revision={activeMeta.revision}
            updatedBy={activeMeta.updatedBy}
            updatedAt={activeMeta.updatedAt}
            disabled={pending}
            onClick={openHistory}
          />
        }
      />

      <div className="mt-8 grid min-h-0 gap-6 lg:flex-1 lg:grid-cols-[236px_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="overflow-x-auto pb-1 lg:overflow-visible lg:pb-0">
            <div
              role="tablist"
              aria-label="Page sections"
              aria-orientation={verticalTabs ? "vertical" : "horizontal"}
              className="flex w-max gap-1 rounded-full border border-border/60 bg-card p-1 shadow-card lg:w-full lg:flex-col lg:rounded-3xl lg:p-2"
            >
              <LayoutGroup id="page-section-tabs">
                {SECTION_KEYS.map((key) => {
                  const selected = active === key

                  return (
                    <button
                      key={key}
                      ref={(node) => {
                        if (node) tabRefs.current.set(key, node)
                        else tabRefs.current.delete(key)
                      }}
                      id={`section-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`section-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActive(key)}
                      onKeyDown={(event) => handleTabKeyDown(event, key)}
                      className={cn(
                        "relative cursor-pointer rounded-full px-4 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:w-full",
                        selected
                          ? "text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {selected ? <TabIndicator layoutId="page-section-tab-pill" /> : null}
                      <span className="relative z-10 flex items-center gap-2">
                        {SECTION_DEFINITIONS[key].title}
                      </span>
                      {dirty[key] ? (
                        <>
                          <motion.span
                            aria-hidden="true"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: reduceMotion ? 0 : 0.18 }}
                            className="absolute bottom-1 left-1/2 z-10 h-0.75 w-4 -translate-x-1/2 rounded-full bg-warning lg:top-1/2 lg:bottom-auto lg:left-2 lg:h-4 lg:w-0.75 lg:translate-x-0 lg:-translate-y-1/2"
                          />
                          <span className="sr-only">Unsaved changes</span>
                        </>
                      ) : null}
                    </button>
                  )
                })}
              </LayoutGroup>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <motion.div
            key={active}
            role="tabpanel"
            id={`section-panel-${active}`}
            aria-labelledby={`section-tab-${active}`}
            tabIndex={0}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
            className="outline-none"
          >
            <FieldGroupForm
              groups={activeDefinition.groups}
              values={values[active]}
              baselineValues={saved[active]}
              idPrefix={`section-${active}`}
              onChange={(next) => {
                const key = active
                inReviewEdit.intercept(
                  key,
                  sections[key]?.record.draft_state === "in_review",
                  next,
                  (value) => setValues((current) => ({ ...current, [key]: value })),
                )
              }}
            />
          </motion.div>
        </div>
      </div>

      <InReviewEditDialog
        open={inReviewEdit.open}
        onOpenChange={(open) => {
          if (!open) inReviewEdit.cancel()
        }}
        onContinue={inReviewEdit.continueEditing}
      />

      <UnsavedChangesGuard dirty={hasDirty} onSave={saveAll} />

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{activeDefinition.title} version history</DialogTitle>
            <DialogDescription>
              Every saved version, newest first.
              {isAdmin ? " Restoring republishes that version and keeps the history." : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-1">
            <VersionList
              versions={historyVersions}
              loading={historyLoading}
              error={historyError}
              publishedVersionId={sections[active]?.record.published_version_id ?? null}
              draftVersionId={sections[active]?.record.draft_version_id ?? null}
              canRestore={isAdmin}
              pending={pending}
              onRestore={restore}
              onView={openVersion}
              reduceMotion={reduceMotion}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setHistoryOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={snapshotLoading || snapshotVersion !== null || snapshotError !== null}
        onOpenChange={(next) => {
          if (!next) closeVersion()
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {snapshotVersion ? `Version ${snapshotVersion.version_number}` : "Version snapshot"}
            </DialogTitle>
            <DialogDescription>
              {snapshotVersion
                ? `${snapshotVersion.created_by?.name ?? "Unknown"} · ${formatDateTime(snapshotVersion.created_at)}. Read-only.`
                : "Read-only snapshot of the saved version."}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[min(65vh,32rem)] overflow-y-auto rounded-2xl bg-card">
            {snapshotLoading ? (
              <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                Loading snapshot…
              </p>
            ) : snapshotError ? (
              <InlineAlert className="m-4">{snapshotError}</InlineAlert>
            ) : snapshotVersion ? (
              <fieldset disabled className="min-w-0">
                <FieldGroupForm
                  groups={activeDefinition.groups}
                  values={versionValues(snapshotVersion)}
                  previousValues={snapshotPrevious ? versionValues(snapshotPrevious) : undefined}
                  idPrefix={`section-version-${snapshotVersion.version_number}`}
                  onChange={() => {}}
                />
              </fieldset>
            ) : null}
          </div>

          <DialogFooter className="sm:justify-between">
            <Button type="button" variant="ghost" onClick={backFromVersion}>
              Back
            </Button>
            <Button type="button" variant="ghost" onClick={closeVersion}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
