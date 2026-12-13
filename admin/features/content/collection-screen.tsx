"use client"

import { LayoutGroup, motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import { clampToVerticalList } from "@/features/content/vertical-list-modifier"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  EyeOff,
  FilePlus2,
  Globe2,
  GripVertical,
  History,
  Loader2,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  RefreshCw,
  SearchX,
  Send,
  Save,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { InlineAlert } from "@/components/shared/inline-alert"
import { AnimatedList } from "@/components/shared/animated-list"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { InReviewEditDialog } from "@/components/shared/in-review-edit-dialog"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterPill } from "@/components/shared/filter-pill"
import { PageHeader } from "@/components/shared/page-header"
import { RevisionHistoryButton } from "@/components/shared/revision-line"
import { SearchInput } from "@/components/shared/search-input"
import { ViewTabs } from "@/components/shared/view-tabs"
import { useSession } from "@/components/providers/session-provider"
import { useInvalidatePickerRecords } from "@/components/providers/picker-records-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldGroupForm } from "@/features/content/field-group-form"
import { VersionList } from "@/features/content/version-list"
import { useActionToast } from "@/hooks/use-action-toast"
import { useInReviewEdit } from "@/hooks/use-in-review-edit"
import { useMediaQuery } from "@/hooks/use-media-query"
import {
  approveLegalPageRecord,
  createContentRecord,
  deleteContentRecord,
  loadContentVersion,
  loadContentVersions,
  publishContentRecord,
  reorderContentRecords,
  rollbackContentRecord,
  saveContentDraft,
  submitContentRecord,
  unpublishContentRecord,
} from "@/lib/actions/content"
import type { Collection, ContentVersion, ContentVersionSummary } from "@/lib/api/types"
import {
  CONTENT_STATE_TONES as CONTENT_TONES,
  contentState,
  contentStateLabel,
  type ContentRecord,
  type ContentState,
} from "@/lib/content-state"
import { asString, cloneValues, isSameValues } from "@/lib/forms"
import { formatDateTime } from "@/lib/time"
import type { FieldGroup, FieldOption } from "@/lib/types/fields"
import type { FormValues } from "@/lib/types/forms"
import { toneText } from "@/lib/tone"
import { cn } from "@/lib/utils"

export type CollectionSnapshot = {
  records: Record<string, ContentRecord[]>
  values: Record<string, Record<string, FormValues>>
}

export type CollectionViewConfig = {
  id: string
  /** Wire collection name sent to the API. */
  collection: Collection
  /** Admin path revalidated after a write. */
  path: string
  label: string
  /** Singular noun for the add button and an untitled record. */
  singular: string
  records: ContentRecord[]
  values: Record<string, FormValues>
  /** Builds the name shown in the rail, the header and the search. */
  title: (values: FormValues) => string
  /** Extra text searched alongside the title. */
  searchText?: (values: FormValues) => string
  description: (recordId: string, snapshot: CollectionSnapshot) => string | undefined
  groups: (snapshot: CollectionSnapshot) => readonly FieldGroup[]
  filter?: {
    field: string
    options: (snapshot: CollectionSnapshot) => readonly FieldOption[]
  }
  /** Extra rail meta after the state, such as a category name. */
  meta?: (recordId: string, snapshot: CollectionSnapshot) => string | undefined
  /** True when the backend requires a client approval for this version to publish. */
  requiresApproval?: boolean
  /** True when a second Admin must approve the current draft before publishing. */
  requiresLegalApproval?: boolean
  /** Omit for fixed collections that cannot be created from the UI. */
  create?: (snapshot: CollectionSnapshot) => {
    record: ContentRecord
    values: FormValues
    slug?: string | null
    kind?: string | null
  }
}

type ViewState = {
  records: ContentRecord[]
  values: Record<string, FormValues>
  saved: Record<string, FormValues>
}

type Busy =
  | "create"
  | "save"
  | "submit"
  | "publish"
  | "unpublish"
  | "delete"
  | "restore"
  | "approve"
  | "reorder"

/** Collections the API seeds and never lets the UI create or delete. */
const FIXED_COLLECTIONS = new Set<Collection>(["page-sections", "legal-pages", "site-settings"])

/** Rows shown per page in the collection list. */
const PAGE_SIZE = 20

function RecordRow({
  id,
  title,
  extra,
  state,
  dirty,
  selected,
  reorderable,
  pending,
  freezeHighlight,
  onSelect,
  onDelete,
  layoutId,
}: {
  id: string
  title: string
  extra?: string
  state: ContentState
  dirty: boolean
  selected: boolean
  reorderable: boolean
  pending: boolean
  freezeHighlight: boolean
  onSelect: () => void
  onDelete?: () => void
  layoutId: string
}) {
  const tone = toneText[CONTENT_TONES[state]]
  const reduceMotion = useReducedMotion()
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    disabled: !reorderable || pending,
  })
  const draggable = reorderable && !pending

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group/record relative",
        draggable && "cursor-grab active:cursor-grabbing",
        isDragging && "z-30 rotate-2 rounded-2xl ring-1 ring-border",
      )}
      {...(draggable ? listeners : {})}
    >
      {reorderable ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          aria-label={`Drag to reorder ${title}`}
          title="Drag to reorder"
          disabled={pending}
          className="absolute top-1/2 left-1.5 z-20 grid size-6 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        onClick={onSelect}
        className={cn(
          "relative w-full rounded-2xl py-2.5 pr-10 text-left transition-colors duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
          reorderable ? "pl-10" : "pl-3",
          !selected && "hover:bg-card",
        )}
      >
        {selected ? (
          freezeHighlight ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-card shadow-card ring-1 ring-border/60"
            />
          ) : (
            <motion.span
              aria-hidden="true"
              layoutId={layoutId}
              transition={
                reduceMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.35 }
              }
              className="absolute inset-0 rounded-2xl bg-card shadow-card ring-1 ring-border/60"
            />
          )
        ) : null}
        <span className="relative z-10 block truncate pr-4 text-[15px] font-medium">{title}</span>
        <span className="relative z-10 mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <span
            aria-hidden="true"
            className={cn("size-1.5 shrink-0 rounded-full bg-current", tone)}
          />
          <span className="truncate">
            <span className={tone}>{contentStateLabel(state)}</span>
            {extra ? ` · ${extra}` : null}
          </span>
        </span>
        {dirty ? (
          <>
            <span
              aria-hidden="true"
              className="absolute top-3 right-11 z-10 size-1.5 rounded-full bg-warning"
            />
            <span className="sr-only">Unsaved changes</span>
          </>
        ) : null}
      </button>
      {onDelete ? (
        <button
          type="button"
          aria-label={`Delete ${title}`}
          title="Delete"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
          className="absolute top-1/2 right-2 z-20 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground opacity-100 transition-[opacity,background-color,color] outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:opacity-0 lg:group-hover/record:opacity-100"
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  )
}

/**
 * Master–detail editor for a versioned collection.
 *
 * Views are sibling collections or fixed groups of one collection. Each view
 * owns its own records, drafts and saved copies; the header and the actions
 * follow whichever record is selected.
 */
const PICKER_COLLECTIONS = new Set<string>([
  "services",
  "service-categories",
  "projects",
  "proof-items",
])

export function CollectionScreen({
  label,
  views,
  showList = true,
}: {
  label: string
  views: readonly CollectionViewConfig[]
  /** False on a dedicated editor route, where the record is chosen by the URL. */
  showList?: boolean
}) {
  const [viewState, setViewState] = useState<Record<string, ViewState>>(() =>
    Object.fromEntries(
      views.map((view) => [
        view.id,
        {
          records: view.records,
          values: cloneValues(view.values),
          saved: cloneValues(view.values),
        },
      ]),
    ),
  )
  const [activeIds, setActiveIds] = useState<Record<string, string>>(() =>
    Object.fromEntries(views.map((view) => [view.id, view.records[0]?.id ?? ""])),
  )
  const [viewId, setViewId] = useState(views[0].id)
  const [query, setQuery] = useState("")
  const [filterValue, setFilterValue] = useState("all")
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { trackResult } = useActionToast()
  const invalidatePickers = useInvalidatePickerRecords()
  const [confirmUnpublish, setConfirmUnpublish] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inReviewEdit = useInReviewEdit()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPanelOpen, setHistoryPanelOpen] = useState<boolean | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [settling, setSettling] = useState(false)
  const [versions, setVersions] = useState<ContentVersionSummary[]>([])
  const [versionsError, setVersionsError] = useState<string | null>(null)
  const [loadingVersions, setLoadingVersions] = useState(false)
  const [loadedHistoryKey, setLoadedHistoryKey] = useState<string | null>(null)
  const [snapshotVersion, setSnapshotVersion] = useState<ContentVersion | null>(null)
  const [snapshotPrevious, setSnapshotPrevious] = useState<ContentVersion | null>(null)
  const [snapshotLoading, setSnapshotLoading] = useState(false)
  const [snapshotError, setSnapshotError] = useState<string | null>(null)
  const reduceMotion = useReducedMotion()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [listElement, setListElement] = useState<HTMLDivElement | null>(null)
  const setListRef = useCallback((element: HTMLDivElement | null) => setListElement(element), [])
  const dragModifiers = useMemo(
    () => [restrictToVerticalAxis, clampToVerticalList(() => listElement)],
    [listElement],
  )
  const wide = useMediaQuery("(min-width: 1400px)")
  const router = useRouter()
  const { role } = useSession()
  const isAdmin = role === "admin"
  const pending = busy !== null
  const historyPanelVisible = !showList && (historyPanelOpen ?? wide)

  const current = viewState[viewId]
  const view = views.find((entry) => entry.id === viewId) ?? views[0]
  const noun = view.singular.charAt(0).toUpperCase() + view.singular.slice(1)
  const record =
    current.records.find((entry) => entry.id === activeIds[viewId]) ?? current.records[0]
  const recordId = record?.id
  const historyKey = record
    ? `${record.id}:${record.draft_version_id}:${record.published_version_id}`
    : ""
  const values = record ? current.values[record.id] : {}
  const saved = record ? current.saved[record.id] : {}
  const dirty = Boolean(record) && !isSameValues(values, saved)
  const hasDirty = Object.values(viewState).some((entry) =>
    entry.records.some((item) => !isSameValues(entry.values[item.id], entry.saved[item.id])),
  )
  const snapshot: CollectionSnapshot = {
    records: Object.fromEntries(views.map((entry) => [entry.id, viewState[entry.id].records])),
    values: Object.fromEntries(views.map((entry) => [entry.id, viewState[entry.id].values])),
  }

  useEffect(() => {
    if (!settling) return

    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setSettling(false))
    })

    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [settling])

  useEffect(() => {
    if (showList || !recordId) return

    const key = historyKey
    let cancelled = false

    void loadContentVersions({ collection: view.collection, id: recordId }).then((result) => {
      if (cancelled) return

      setLoadingVersions(false)
      setLoadedHistoryKey(key)
      setVersionsError(null)

      if (!result.ok) {
        setVersions([])
        setVersionsError(result.message)
        return
      }

      setVersions(result.data)
    })

    return () => {
      cancelled = true
    }
  }, [showList, view.collection, recordId, historyKey])

  async function persistDraft(): Promise<ContentRecord | null> {
    if (!record) return null

    const result = await trackResult(
      saveContentDraft({
        collection: view.collection,
        id: record.id,
        data: values,
        expectedVersionId: record.draft_version_id,
        path: view.path,
        record,
      }),
      { pending: `Saving ${noun} draft…`, success: `${noun} draft saved` },
    )

    if (!result.ok) return null

    if (PICKER_COLLECTIONS.has(view.collection)) invalidatePickers()
    inReviewEdit.reset()
    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        records: state[viewId].records.map((entry) =>
          entry.id === record.id ? result.data : entry,
        ),
        saved: { ...state[viewId].saved, [record.id]: cloneValues(values) },
      },
    }))

    return result.data
  }

  async function save(): Promise<boolean> {
    if (!record || pending) return false

    setBusy("save")
    setError(null)
    const saved = await persistDraft()
    setBusy(null)
    return saved !== null
  }

  /**
   * Persist every dirty record across all views, for the unsaved-changes guard:
   * its Save must not write only the open record and lose the others' edits.
   */
  async function saveAllDirty(): Promise<boolean> {
    if (pending) return false

    const jobs: {
      viewId: string
      view: CollectionViewConfig
      record: ContentRecord
      values: FormValues
    }[] = []

    for (const view of views) {
      const entry = viewState[view.id]
      for (const item of entry.records) {
        if (isSameValues(entry.values[item.id], entry.saved[item.id])) continue
        jobs.push({ viewId: view.id, view, record: item, values: entry.values[item.id] })
      }
    }

    if (jobs.length === 0) return true

    setBusy("save")
    setError(null)

    const results = await Promise.all(
      jobs.map((job) =>
        saveContentDraft({
          collection: job.view.collection,
          id: job.record.id,
          data: job.values,
          expectedVersionId: job.record.draft_version_id,
          path: job.view.path,
          record: job.record,
        }),
      ),
    )

    const failed = results.find((result) => !result.ok)
    if (failed && !failed.ok) {
      setError(failed.message)
      setBusy(null)
      return false
    }

    setViewState((state) => {
      const next = { ...state }

      jobs.forEach((job, index) => {
        const result = results[index]
        if (!result.ok) return

        const entry = next[job.viewId]
        next[job.viewId] = {
          ...entry,
          records: entry.records.map((item) => (item.id === job.record.id ? result.data : item)),
          saved: { ...entry.saved, [job.record.id]: cloneValues(job.values) },
        }
      })

      return next
    })

    if (jobs.some((job) => PICKER_COLLECTIONS.has(job.view.collection))) invalidatePickers()
    inReviewEdit.reset()
    setBusy(null)
    return true
  }

  function replaceRecord(next: ContentRecord) {
    inReviewEdit.reset()
    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        records: state[viewId].records.map((entry) => (entry.id === next.id ? next : entry)),
      },
    }))
  }

  async function submitForReview() {
    if (!record || pending) return

    setBusy("submit")

    if (dirty && !(await persistDraft())) {
      setBusy(null)
      return
    }

    const result = await trackResult(
      submitContentRecord({
        collection: view.collection,
        id: record.id,
        path: view.path,
      }),
      { pending: `Sending ${noun} for review…`, success: `${noun} sent for review` },
    )

    setBusy(null)

    if (!result.ok) return

    replaceRecord(result.data)
  }

  async function publish() {
    if (!record || pending) return

    setBusy("publish")

    if (dirty && !(await persistDraft())) {
      setBusy(null)
      return
    }

    const result = await trackResult(
      publishContentRecord({
        collection: view.collection,
        id: record.id,
        path: view.path,
      }),
      { pending: `Publishing ${noun}…`, success: `${noun} published` },
    )

    setBusy(null)

    if (!result.ok) return

    replaceRecord(result.data)
  }

  async function unpublish() {
    if (!record || pending) return

    setBusy("unpublish")

    const result = await trackResult(
      unpublishContentRecord({
        collection: view.collection,
        id: record.id,
        path: view.path,
      }),
      { pending: `Unpublishing ${noun}…`, success: `${noun} unpublished` },
    )

    setBusy(null)
    setConfirmUnpublish(false)

    if (!result.ok) return

    const { record: next, values: nextValues } = result.data

    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        records: state[viewId].records.map((entry) => (entry.id === next.id ? next : entry)),
        values: { ...state[viewId].values, [next.id]: nextValues },
        saved: { ...state[viewId].saved, [next.id]: cloneValues(nextValues) },
      },
    }))
  }

  async function remove() {
    if (!record || pending) return

    setBusy("delete")

    const removedId = record.id
    const result = await trackResult(
      deleteContentRecord({
        collection: view.collection,
        id: removedId,
        path: view.path,
      }),
      { pending: `Deleting ${noun}…`, success: `${noun} deleted` },
    )

    setBusy(null)
    setConfirmDelete(false)

    if (!result.ok) return

    if (PICKER_COLLECTIONS.has(view.collection)) invalidatePickers()

    if (!showList) {
      router.push(view.path)
      return
    }

    setViewState((state) => {
      const entry = state[viewId]
      const values = { ...entry.values }
      const saved = { ...entry.saved }
      delete values[removedId]
      delete saved[removedId]

      return {
        ...state,
        [viewId]: {
          records: entry.records.filter((item) => item.id !== removedId),
          values,
          saved,
        },
      }
    })
  }

  async function loadHistory() {
    if (!record) return

    setVersionsError(null)
    setLoadingVersions(true)

    const result = await loadContentVersions({ collection: view.collection, id: record.id })

    setLoadingVersions(false)
    setLoadedHistoryKey(historyKey)

    if (!result.ok) {
      setVersions([])
      setVersionsError(result.message)
      return
    }

    setVersions(result.data)
  }

  function openHistory() {
    if (!record) return

    setHistoryOpen(true)
    void loadHistory()
  }

  async function openVersion(versionId: string) {
    if (!record) return

    setHistoryOpen(false)
    setSnapshotVersion(null)
    setSnapshotPrevious(null)
    setSnapshotError(null)
    setSnapshotLoading(true)

    const summary = versions.find((version) => version.id === versionId)
    const previousSummary = versions
      .filter((version) => summary && version.version_number < summary.version_number)
      .sort((left, right) => right.version_number - left.version_number)[0]

    const [result, previousResult] = await Promise.all([
      loadContentVersion({ collection: view.collection, id: record.id, versionId }),
      previousSummary
        ? loadContentVersion({
            collection: view.collection,
            id: record.id,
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

    if (showList) setHistoryOpen(true)
  }

  async function restore(versionId: string) {
    if (!record || pending) return

    setBusy("restore")
    setVersionsError(null)

    const result = await trackResult(
      rollbackContentRecord({
        collection: view.collection,
        id: record.id,
        versionId,
        path: view.path,
      }),
      { pending: `Restoring ${noun} version…`, success: `${noun} version restored` },
    )

    setBusy(null)

    if (!result.ok) return

    const { record: next, values: nextValues } = result.data

    replaceRecord(next)
    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        values: { ...state[viewId].values, [next.id]: nextValues },
        saved: { ...state[viewId].saved, [next.id]: cloneValues(nextValues) },
      },
    }))
    if (showList) setHistoryOpen(false)
  }

  async function approve() {
    if (!record || pending) return

    setBusy("approve")
    setError(null)

    let current = record
    if (dirty) {
      const persisted = await persistDraft()

      if (!persisted) {
        setBusy(null)
        return
      }

      current = persisted
    }

    if (!current.draft_version_id) {
      setBusy(null)
      setError("Save a draft before asking for approval.")
      return
    }

    const result = await trackResult(
      approveLegalPageRecord({
        id: current.id,
        versionId: current.draft_version_id,
        path: view.path,
      }),
      { pending: `Approving ${noun}…`, success: `${noun} approved` },
    )

    setBusy(null)

    if (!result.ok) return

    const { record: next, values: nextValues } = result.data

    replaceRecord(next)
    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        values: { ...state[viewId].values, [next.id]: nextValues },
        saved: { ...state[viewId].saved, [next.id]: cloneValues(nextValues) },
      },
    }))
  }

  function discard() {
    if (!record) return

    setViewState((state) => ({
      ...state,
      [viewId]: {
        ...state[viewId],
        values: { ...state[viewId].values, [record.id]: cloneValues(saved) },
      },
    }))
  }

  async function add() {
    if (!view.create || pending) return

    const next = view.create(snapshot)

    setBusy("create")

    const result = await trackResult(
      createContentRecord({
        collection: view.collection,
        data: next.values,
        slug: next.slug ?? undefined,
        kind: next.kind ?? undefined,
        path: view.path,
      }),
      { pending: `Creating ${noun}…`, success: `${noun} created` },
    )

    setBusy(null)

    if (!result.ok) return

    if (PICKER_COLLECTIONS.has(view.collection)) invalidatePickers()

    const created = result.data

    setViewState((state) => ({
      ...state,
      [viewId]: {
        records: [...state[viewId].records, created.record],
        values: { ...state[viewId].values, [created.record.id]: created.values },
        saved: { ...state[viewId].saved, [created.record.id]: cloneValues(created.values) },
      },
    }))
    setActiveIds((state) => ({ ...state, [viewId]: created.record.id }))
    setQuery("")
    setFilterValue("all")
    // The record is appended and the filters are cleared, so page by the full
    // count, not the (possibly filtered) visible list.
    setPage(Math.floor(current.records.length / PAGE_SIZE))
  }

  function selectView(next: string) {
    setViewId(next)
    setQuery("")
    setFilterValue("all")
    setPage(0)
  }

  const filterOptions = view.filter ? view.filter.options(snapshot) : []
  const search = query.trim().toLowerCase()
  const visibleRecords = current.records.filter((entry) => {
    const entryValues = current.values[entry.id]
    const haystack = view.searchText ? view.searchText(entryValues) : view.title(entryValues)
    const matchesQuery = search.length === 0 || haystack.toLowerCase().includes(search)
    const matchesFilter =
      !view.filter ||
      filterValue === "all" ||
      asString(entryValues[view.filter.field]) === filterValue

    return matchesQuery && matchesFilter
  })

  const pageCount = Math.max(1, Math.ceil(visibleRecords.length / PAGE_SIZE))
  const pageIndex = Math.min(page, pageCount - 1)
  const pageStart = pageIndex * PAGE_SIZE
  const pageRecords = visibleRecords.slice(pageStart, pageStart + PAGE_SIZE)

  async function persistOrder(nextVisibleIds: string[]) {
    if (pending) return

    const visible = new Set(visibleRecords.map((entry) => entry.id))
    let cursor = 0
    const nextCurrentIds = current.records.map((entry) =>
      visible.has(entry.id) ? nextVisibleIds[cursor++] : entry.id,
    )
    const siblings = views.filter((entry) => entry.collection === view.collection)
    const order = siblings.flatMap((entry) =>
      entry.id === view.id ? nextCurrentIds : viewState[entry.id].records.map((item) => item.id),
    )
    const previous = new Map(siblings.map((sibling) => [sibling.id, viewState[sibling.id].records]))

    applyOrder(order)

    setBusy("reorder")

    const result = await trackResult(
      reorderContentRecords({
        collection: view.collection,
        ids: order,
        path: view.path,
      }),
      { pending: `Saving ${view.label} order…`, success: `${view.label} order saved` },
    )

    setBusy(null)

    if (!result.ok) {
      setViewState((state) => {
        const next = { ...state }

        for (const [id, records] of previous) {
          next[id] = { ...state[id], records }
        }

        return next
      })
    }
  }

  function applyOrder(ids: string[]) {
    const position = new Map(ids.map((id, index) => [id, index]))
    const siblings = views.filter((entry) => entry.collection === view.collection)

    setViewState((state) => {
      const next = { ...state }

      for (const sibling of siblings) {
        next[sibling.id] = {
          ...state[sibling.id],
          records: [...state[sibling.id].records].sort(
            (a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0),
          ),
        }
      }

      return next
    })
  }

  function moveRecord(direction: -1 | 1) {
    if (!record || pending) return

    const ids = visibleRecords.map((entry) => entry.id)
    const index = ids.indexOf(record.id)
    const target = index + direction
    if (index === -1 || target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    void persistOrder(ids)
  }

  function handleDragStart(event: DragStartEvent) {
    setDraggingId(String(event.active.id))
  }

  function handleDragCancel() {
    setDraggingId(null)
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null)

    const { active, over } = event
    if (!over || active.id === over.id) return

    const ids = visibleRecords.map((entry) => entry.id)
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from === -1 || to === -1) return

    setSettling(true)
    void persistOrder(arrayMove(ids, from, to))
  }

  if (!record) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          title={`No ${view.label.toLowerCase()} yet`}
          description={`Create the first ${view.singular} to start editing.`}
        />
        <EmptyState
          icon={FilePlus2}
          tone="info"
          title="This list is empty"
          description="New records will appear here once you create them."
          className="mt-8"
          action={
            view.create ? (
              <Button type="button" data-new-record="" aria-keyshortcuts="Shift+N" onClick={add}>
                <Plus aria-hidden="true" className="size-4" />
                New {view.singular}
              </Button>
            ) : undefined
          }
        />
      </div>
    )
  }

  const recordState = contentState(record)
  const historyLoading = loadingVersions || (!showList && loadedHistoryKey !== historyKey)
  const canSubmit = !isAdmin && recordState !== "published" && record.draft_state !== "in_review"
  const canPublish = isAdmin && recordState !== "published"
  const canUnpublish = isAdmin && record.published_version_id !== null
  const canDelete =
    isAdmin && !FIXED_COLLECTIONS.has(view.collection) && record.published_version_id === null
  const visibleIndex = visibleRecords.findIndex((entry) => entry.id === record.id)
  const canReorder =
    isAdmin && !FIXED_COLLECTIONS.has(view.collection) && current.records.length > 1
  const canMoveUp = canReorder && visibleIndex > 0
  const canMoveDown = canReorder && visibleIndex >= 0 && visibleIndex < visibleRecords.length - 1
  const showMore = canUnpublish || canDelete || canReorder
  const approvalBlocked =
    Boolean(view.requiresApproval) && recordState !== "published" && !record.approval?.active
  const canApprove =
    isAdmin &&
    Boolean(view.requiresLegalApproval) &&
    recordState !== "published" &&
    record.draft_version_id !== null

  return (
    <div
      className={cn(
        "flex w-full flex-col",
        showList
          ? "lg:h-full lg:min-h-0 lg:overflow-hidden"
          : "min-[1400px]:h-full min-[1400px]:min-h-0 min-[1400px]:overflow-hidden",
      )}
    >
      {!showList ? (
        <Link
          href={view.path}
          className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to {view.label.toLowerCase()}
        </Link>
      ) : null}
      <PageHeader
        title={view.title(values) || `Untitled ${view.singular}`}
        description={view.description(record.id, snapshot)}
        badge={showList ? undefined : contentStateLabel(recordState)}
        badgeTone={CONTENT_TONES[recordState]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" disabled={!dirty || pending} onClick={discard}>
              <Undo2 aria-hidden="true" className="size-4" />
              Discard
            </Button>
            <Button
              type="button"
              data-save-primary=""
              aria-keyshortcuts="Control+S Meta+S"
              disabled={!dirty || pending}
              onClick={save}
            >
              <Save aria-hidden="true" className="size-4" />
              {busy === "save" ? "Saving…" : "Save changes"}
            </Button>
            {canSubmit ? (
              <Button type="button" variant="warning" disabled={pending} onClick={submitForReview}>
                <Send aria-hidden="true" className="size-4" />
                {busy === "submit" ? "Submitting…" : "Submit for review"}
              </Button>
            ) : null}
            {canPublish ? (
              <Button
                type="button"
                variant="success"
                disabled={pending || approvalBlocked}
                title={approvalBlocked ? "A client approval is required first" : undefined}
                onClick={publish}
              >
                <Globe2 aria-hidden="true" className="size-4" />
                {busy === "publish" ? "Publishing…" : "Publish"}
              </Button>
            ) : null}
            {canApprove ? (
              <Button type="button" variant="info" disabled={pending} onClick={approve}>
                <BadgeCheck aria-hidden="true" className="size-4" />
                {busy === "approve" ? "Approving…" : "Approve draft"}
              </Button>
            ) : null}
            {showMore ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      disabled={pending}
                      aria-label="More actions"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                    >
                      <MoreHorizontal aria-hidden="true" className="size-4" />
                      <span className="hidden sm:inline">More</span>
                    </button>
                  }
                />
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    {canReorder ? (
                      <DropdownMenuItem
                        disabled={pending || !canMoveUp}
                        onClick={() => moveRecord(-1)}
                      >
                        <ArrowUp aria-hidden="true" className="size-4" />
                        Move up
                      </DropdownMenuItem>
                    ) : null}
                    {canReorder ? (
                      <DropdownMenuItem
                        disabled={pending || !canMoveDown}
                        onClick={() => moveRecord(1)}
                      >
                        <ArrowDown aria-hidden="true" className="size-4" />
                        Move down
                      </DropdownMenuItem>
                    ) : null}
                    {canUnpublish ? (
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={pending || dirty}
                        onClick={() => setConfirmUnpublish(true)}
                      >
                        <EyeOff aria-hidden="true" className="size-4" />
                        Unpublish
                      </DropdownMenuItem>
                    ) : null}
                    {canDelete ? (
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={pending || dirty}
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                        Delete
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        }
        footer={
          <RevisionHistoryButton
            revision={record.revision}
            updatedBy={record.updatedBy}
            updatedAt={record.updatedAt}
            disabled={pending}
            expanded={showList ? undefined : historyPanelVisible}
            label={
              showList || !historyPanelVisible ? "Show version history" : "Hide version history"
            }
            onClick={showList ? openHistory : () => setHistoryPanelOpen(!historyPanelVisible)}
          />
        }
      />

      {approvalBlocked && isAdmin ? (
        <InlineAlert tone="warning" className="mt-4">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>This version needs an active client approval before it can be published.</span>
            <Link
              href={`/approvals?record=${record.id}`}
              className="shrink-0 rounded-full border border-warning/30 px-3 py-1 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              Record approval
            </Link>
          </span>
        </InlineAlert>
      ) : null}

      {view.requiresLegalApproval && isAdmin ? (
        <InlineAlert tone="neutral" className="mt-4">
          A legal page needs a second Admin to approve the current draft before it can be published.
          Approval creates a new version, so it must be approved again after further edits.
        </InlineAlert>
      ) : null}

      {error ? <InlineAlert className="mt-4">{error}</InlineAlert> : null}

      {views.length > 1 ? (
        <div className="mt-6">
          <ViewTabs
            label={label}
            views={views}
            value={viewId}
            onChange={selectView}
            panelIdPrefix="collection-panel"
            counts={Object.fromEntries(
              views.map((entry) => [entry.id, viewState[entry.id].records.length]),
            )}
          />
        </div>
      ) : null}

      {/* FIX: grid itself needs `min-h-0` so it can shrink below its content. */}
      <motion.div
        key={view.id}
        role="tabpanel"
        id={`collection-panel-${view.id}`}
        aria-labelledby={views.length > 1 ? `view-tab-${view.id}` : undefined}
        initial={reduceMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
        className={cn(
          "mt-6 grid min-h-0 gap-6",
          showList
            ? "lg:min-h-0 lg:flex-1 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch lg:gap-8"
            : historyPanelVisible
              ? "min-[1400px]:min-h-0 min-[1400px]:flex-1 min-[1400px]:grid-cols-[300px_minmax(0,1fr)] min-[1400px]:items-stretch min-[1400px]:gap-8"
              : "min-[1400px]:min-h-0 min-[1400px]:flex-1",
        )}
      >
        {showList ? (
          // FIX: left column is a bounded flex column — chrome is shrink-0,
          // the list wrapper is flex-1 min-h-0 and owns the scroll.
          <div className="flex min-w-0 flex-col lg:min-h-0 lg:overflow-hidden">
            {/* Fixed chrome: search + new button + filter pills */}
            <div className="shrink-0">
              <div className="flex items-center gap-4 pt-1 pl-1">
                <SearchInput
                  id={`collection-search-${view.id}`}
                  value={query}
                  label={`Search ${view.label.toLowerCase()}`}
                  className="min-w-0 flex-1"
                  onChange={(value) => {
                    setQuery(value)
                    setPage(0)
                  }}
                />
                {view.create ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    data-new-record=""
                    aria-keyshortcuts="Shift+N"
                    aria-label={`New ${view.singular}`}
                    title={`New ${view.singular}`}
                    onClick={add}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                  </Button>
                ) : null}
              </div>

              {view.filter ? (
                <LayoutGroup id="collection-filters">
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <FilterPill
                      active={filterValue === "all"}
                      layoutId="collection-filter-pill"
                      reduceMotion={reduceMotion}
                      onClick={() => {
                        setFilterValue("all")
                        setPage(0)
                      }}
                    >
                      All
                    </FilterPill>
                    {filterOptions.map((option) => (
                      <FilterPill
                        key={option.value}
                        active={filterValue === option.value}
                        layoutId="collection-filter-pill"
                        reduceMotion={reduceMotion}
                        onClick={() => {
                          setFilterValue(option.value)
                          setPage(0)
                        }}
                      >
                        {option.label}
                      </FilterPill>
                    ))}
                  </div>
                </LayoutGroup>
              ) : null}
            </div>

            {/* FIX: only this block scrolls. */}
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
              {/* A stable id keeps dnd-kit's generated aria ids equal on server and client. */}
              <DndContext
                id="collection-reorder"
                sensors={sensors}
                modifiers={dragModifiers}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={pageRecords.map((entry) => entry.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div ref={setListRef}>
                    <AnimatedList
                      items={pageRecords}
                      getKey={(entry) => entry.id}
                      animateLayout={draggingId === null && !settling}
                      className={cn(
                        "flex flex-col gap-1 rounded-3xl border border-border/60 bg-card/50 p-2 shadow-sm",
                        visibleRecords.length === 0 && "hidden",
                      )}
                    >
                      {(entry) => {
                        const state = contentState(entry)
                        const extra = view.meta?.(entry.id, snapshot)
                        const deletable =
                          isAdmin &&
                          !FIXED_COLLECTIONS.has(view.collection) &&
                          entry.published_version_id === null

                        return (
                          <RecordRow
                            id={entry.id}
                            title={
                              view.title(current.values[entry.id]) || `Untitled ${view.singular}`
                            }
                            extra={extra}
                            state={state}
                            dirty={!isSameValues(current.values[entry.id], current.saved[entry.id])}
                            selected={entry.id === record.id}
                            reorderable={canReorder}
                            pending={pending}
                            freezeHighlight={draggingId === entry.id || settling}
                            onSelect={() =>
                              setActiveIds((state) => ({ ...state, [viewId]: entry.id }))
                            }
                            onDelete={
                              deletable
                                ? () => {
                                    setActiveIds((state) => ({ ...state, [viewId]: entry.id }))
                                    setConfirmDelete(true)
                                  }
                                : undefined
                            }
                            layoutId={`collection-record-active-${view.id}`}
                          />
                        )
                      }}
                    </AnimatedList>
                  </div>
                </SortableContext>
              </DndContext>

              {pageCount > 1 ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
                  <p className="text-sm text-muted-foreground tabular-nums">
                    Showing {pageStart + 1}–{pageStart + pageRecords.length} of{" "}
                    {visibleRecords.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pageIndex === 0}
                      onClick={() => setPage(pageIndex - 1)}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      Page {pageIndex + 1} of {pageCount}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pageIndex >= pageCount - 1}
                      onClick={() => setPage(pageIndex + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}

              {visibleRecords.length === 0 ? (
                <EmptyState
                  icon={SearchX}
                  tone="info"
                  title="Nothing matches that search"
                  description="Try a different word, or clear the search and filter."
                  className="mt-4"
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery("")
                        setFilterValue("all")
                        setPage(0)
                      }}
                    >
                      <X aria-hidden="true" className="size-4" />
                      Clear search and filter
                    </Button>
                  }
                />
              ) : null}
            </div>
          </div>
        ) : historyPanelVisible ? (
          <aside
            aria-label="Version history"
            className="order-1 flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card min-[1400px]:h-full"
          >
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2.5 text-base font-semibold">
                  <span className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <History aria-hidden="true" className="size-4" />
                  </span>
                  Version history
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {historyLoading
                    ? "Loading versions…"
                    : `${versions.length} ${versions.length === 1 ? "saved version" : "saved versions"}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Refresh history"
                  title="Refresh history"
                  disabled={historyLoading}
                  onClick={() => void loadHistory()}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={cn("size-4", historyLoading && "animate-spin")}
                  />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Hide version history"
                  title="Hide version history"
                  onClick={() => setHistoryPanelOpen(false)}
                >
                  <PanelLeftClose aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2">
              <VersionList
                versions={versions}
                loading={historyLoading}
                error={versionsError}
                publishedVersionId={record.published_version_id}
                draftVersionId={record.draft_version_id}
                canRestore={isAdmin}
                pending={pending}
                onRestore={restore}
                onView={openVersion}
                reduceMotion={reduceMotion}
              />
            </div>

            {isAdmin ? (
              <p className="mx-4 mb-4 rounded-lg bg-muted/50 px-4 py-3 text-sm text-pretty text-muted-foreground">
                Restoring republishes that version and keeps the history.
              </p>
            ) : null}
          </aside>
        ) : null}

        {/* FIX: right column scrolls independently; no `h-full` stretch. */}
        <div
          className={cn(
            "min-w-0",
            showList
              ? "min-h-0 lg:overflow-y-auto"
              : cn(
                  "min-h-0",
                  historyPanelVisible ? "order-2 min-[1400px]:overflow-hidden" : "order-1",
                ),
          )}
        >
          <motion.div
            key={record.id}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
            className="min-h-0"
          >
            <FieldGroupForm
              groups={view.groups(snapshot)}
              values={values}
              baselineValues={saved}
              idPrefix={`${view.id}-${record.id}`}
              onChange={(next) =>
                inReviewEdit.intercept(
                  record.id,
                  record.draft_state === "in_review",
                  next,
                  (value) =>
                    setViewState((state) => ({
                      ...state,
                      [viewId]: {
                        ...state[viewId],
                        values: { ...state[viewId].values, [record.id]: value },
                      },
                    })),
                )
              }
            />
          </motion.div>
        </div>
      </motion.div>

      <Dialog open={confirmUnpublish} onOpenChange={setConfirmUnpublish}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Unpublish this {view.singular}?</DialogTitle>
            <DialogDescription>
              It leaves the public site until you publish it again. A draft copy is kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmUnpublish(false)}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={unpublish}>
              <EyeOff aria-hidden="true" className="size-4" />
              {busy === "unpublish" ? "Unpublishing…" : "Unpublish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete this ${view.singular}?`}
        description="It is removed from the admin and cannot be recovered. Publish state and version history go with it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={busy === "delete"}
        confirmIcon={Trash2}
        onConfirm={remove}
      />

      <InReviewEditDialog
        open={inReviewEdit.open}
        onOpenChange={(open) => {
          if (!open) inReviewEdit.cancel()
        }}
        onContinue={inReviewEdit.continueEditing}
      />

      <UnsavedChangesGuard dirty={hasDirty} onSave={saveAllDirty} />

      {showList ? (
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Version history</DialogTitle>
              <DialogDescription>
                Every saved version, newest first.
                {isAdmin ? " Restoring republishes that version and keeps the history." : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-1">
              <VersionList
                versions={versions}
                loading={historyLoading}
                error={versionsError}
                publishedVersionId={record.published_version_id}
                draftVersionId={record.draft_version_id}
                canRestore={isAdmin}
                pending={pending}
                onRestore={restore}
                onView={openVersion}
                reduceMotion={reduceMotion}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setHistoryOpen(false)}>
                <X aria-hidden="true" className="size-4" />
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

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
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Loading snapshot…
              </p>
            ) : snapshotError ? (
              <InlineAlert className="m-4">{snapshotError}</InlineAlert>
            ) : snapshotVersion ? (
              <fieldset disabled className="min-w-0">
                <FieldGroupForm
                  groups={view.groups(snapshot)}
                  values={snapshotVersion.data as FormValues}
                  previousValues={snapshotPrevious?.data as FormValues | undefined}
                  idPrefix={`version-${snapshotVersion.version_number}`}
                  onChange={() => {}}
                />
              </fieldset>
            ) : null}
          </div>

          <DialogFooter className="sm:justify-between">
            <Button type="button" variant="ghost" onClick={backFromVersion}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back
            </Button>
            <Button type="button" variant="ghost" onClick={closeVersion}>
              <X aria-hidden="true" className="size-4" />
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
