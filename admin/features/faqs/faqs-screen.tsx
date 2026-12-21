"use client"

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import { clampToVerticalList } from "@/features/content/vertical-list-modifier"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  Globe2,
  GripVertical,
  History,
  MessageCircleQuestion,
  MoreHorizontal,
  Pencil,
  Plus,
  SearchX,
  Send,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react"

import { useSaveEvents, useSaveQueue } from "@/components/providers/save-queue-provider"
import { useSession } from "@/components/providers/session-provider"
import { AnimatedList } from "@/components/shared/animated-list"
import { Chip } from "@/components/shared/chip"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DetailSection } from "@/components/shared/detail-panel"
import { EditorActionBar } from "@/components/shared/editor-action-bar"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterPill } from "@/components/shared/filter-pill"
import { InReviewEditDialog } from "@/components/shared/in-review-edit-dialog"
import { PageHeader } from "@/components/shared/page-header"
import { RevisionHistoryButton } from "@/components/shared/revision-line"
import { SearchInput } from "@/components/shared/search-input"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { VersionList } from "@/features/content/version-list"
import { useVersionSnapshot, VersionSnapshotDialog } from "@/features/content/version-snapshot"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { FAQ_FIELDS } from "@/config/faq-fields"
import { FieldRenderer } from "@/features/content/field-renderer"
import { useActionToast } from "@/hooks/use-action-toast"
import { useInReviewEdit } from "@/hooks/use-in-review-edit"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  createContentRecord,
  deleteContentRecord,
  loadContentVersions,
  publishContentRecord,
  reorderContentRecords,
  rollbackContentRecord,
  saveContentDraft,
  submitContentRecord,
  unpublishContentRecord,
} from "@/lib/actions/content"
import type { LoadedCollection } from "@/lib/api/content"
import type { ContentVersionSummary } from "@/lib/api/types"
import {
  CONTENT_STATE_TONES,
  contentState,
  contentStateLabel,
  type ContentRecord,
  type ContentState,
} from "@/lib/content-state"
import { asString, cloneValues, getFieldValue, isSameValues, setFieldValue } from "@/lib/forms"
import { parseSaveKey, saveKey } from "@/lib/save-queue"
import type { FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

import { countByState, filterFaqs, type FaqStateFilter } from "./group-faqs"

type Busy = "create" | "submit" | "publish" | "unpublish" | "delete" | "reorder" | "restore"

const FILTERS: { value: FaqStateFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "in_review", label: "In review" },
  { value: "published", label: "Published" },
  { value: "unpublished_changes", label: "Unpublished changes" },
]

const STATE_NOTES: Record<ContentState, string> = {
  draft: "Not published",
  in_review: "Waiting for review",
  published: "Shown on the landing page",
  unpublished_changes: "Newer draft than the published version",
}

const SHEET_GROUP = FAQ_FIELDS.find((group) =>
  group.fields.some((field) => field.name === "question"),
)
const SHEET_FIELDS = SHEET_GROUP?.fields ?? []

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== id))
}

function FaqRow({
  id,
  question,
  answer,
  revision,
  updatedBy,
  updatedAt,
  stateLabel,
  tone,
  reorderable,
  pending,
  isDropTarget,
  onOpen,
  onHistory,
  suppressClick,
  actions,
}: {
  id: string
  question: string
  answer: string
  revision: number
  updatedBy: string
  updatedAt: string
  stateLabel: string
  tone: (typeof CONTENT_STATE_TONES)[ContentState]
  reorderable: boolean
  pending: boolean
  isDropTarget: boolean
  onOpen: () => void
  onHistory: () => void
  suppressClick: { current: boolean }
  actions: ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !reorderable || pending })

  function open() {
    if (suppressClick.current) return
    onOpen()
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...(reorderable ? listeners : {})}
      onClick={open}
      className={cn(
        "group relative cursor-pointer rounded-2xl bg-card p-4 shadow-card ring-1 ring-transparent transition-[box-shadow,background-color,ring-color,transform] duration-200 ease-out hover:shadow-raised",
        isDragging && "z-30 cursor-grabbing shadow-raised ring-border",
        isDropTarget && !isDragging && "bg-primary/5 ring-2 ring-primary/25",
      )}
    >
      <div className="flex items-start gap-3">
        {reorderable ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            aria-label={`Drag to reorder ${question}`}
            title="Drag to reorder"
            disabled={pending}
            onClick={(event) => event.stopPropagation()}
            className="mt-0.5 grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GripVertical aria-hidden="true" className="size-4" />
          </button>
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                open()
              }}
              className="min-w-0 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <span className="block text-[15px] font-medium text-pretty">{question}</span>
            </button>

            <div
              className="flex flex-wrap items-center justify-end gap-1.5"
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <Chip tone={tone} dot>
                {stateLabel}
              </Chip>
              {actions}
            </div>
          </div>

          <p className="line-clamp-2 text-sm text-pretty text-muted-foreground">
            {answer || "No answer yet."}
          </p>
          <div
            className="mt-2"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <RevisionHistoryButton
              revision={revision}
              updatedBy={updatedBy}
              updatedAt={updatedAt}
              disabled={pending}
              onClick={() => {
                if (!suppressClick.current) onHistory()
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function FaqsScreen({ faqs }: { faqs: LoadedCollection }) {
  const queue = useSaveQueue()
  const [initial] = useState(() => {
    const values = cloneValues(faqs.values)
    const confirmed = cloneValues(faqs.values)
    let records = [...faqs.records]
    const entries = queue
      .getSnapshot()
      .entries.filter((entry) => parseSaveKey(entry.key).collection === "faqs")

    for (const entry of entries) {
      const { id } = parseSaveKey(entry.key)
      const payload = cloneValues(entry.payload)

      if (entry.status === "failed") continue

      values[id] = payload
      if (entry.status === "succeeded" && entry.result && "draft_version_id" in entry.result) {
        const result = entry.result
        confirmed[id] = payload
        records = records.map((item) => (item.id === id ? result : item))
      }
    }

    return { values, confirmed, records }
  })
  const [records, setRecords] = useState(initial.records)
  const [values, setValues] = useState(initial.values)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<FormValues>({})
  const [query, setQuery] = useState("")
  const [state, setState] = useState<FaqStateFilter>("all")
  const [busy, setBusy] = useState<Busy | null>(null)
  const confirmed = useRef<Record<string, FormValues>>(initial.confirmed)
  const [confirmUnpublish, setConfirmUnpublish] = useState<ContentRecord | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ContentRecord | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [settling, setSettling] = useState(false)
  const [historyFor, setHistoryFor] = useState<ContentRecord | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [versions, setVersions] = useState<ContentVersionSummary[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [versionsError, setVersionsError] = useState<string | null>(null)
  const reduceMotion = useReducedMotion()
  const versionSnapshot = useVersionSnapshot({
    collection: "faqs",
    recordId: historyFor?.id,
    versions,
  })
  const { trackResult } = useActionToast()
  const { role } = useSession()
  const inReviewEdit = useInReviewEdit()
  const isAdmin = role === "admin"
  const pending = busy !== null
  const suppressClick = useRef(false)
  // Focus the sheet body on open so the revision button in the header never steals it.
  const sheetBodyRef = useRef<HTMLDivElement>(null)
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

  const visible = filterFaqs({ records, values, query, state })
  const visibleIds = visible.map((record) => record.id)
  const counts = countByState(records)
  const selected = selectedId ? (records.find((record) => record.id === selectedId) ?? null) : null
  const selectedValues = selectedId ? (values[selectedId] ?? {}) : {}
  const draftDirty = selected !== null && !isSameValues(draft, selectedValues)
  const reorderable = isAdmin && records.length > 1

  function entryOf(id: string): FormValues {
    return values[id] ?? {}
  }

  function openFaq(id: string) {
    const entry = queue
      .getSnapshot()
      .entries.find((item) => item.key === saveKey("faqs", id) && item.status !== "succeeded")
    setSelectedId(id)
    setDraft(cloneValues(entry ? entry.payload : (values[id] ?? {})))
    inReviewEdit.reset()
  }

  function closeFaq() {
    setSelectedId(null)
    setDraft({})
    inReviewEdit.reset()
  }

  function requestClose() {
    if (draftDirty) {
      setConfirmClose(true)
      return
    }

    closeFaq()
  }

  function discard() {
    if (selectedId) {
      const key = saveKey("faqs", selectedId)
      const entry = queue.getSnapshot().entries.find((item) => item.key === key)
      if (entry?.status === "failed") queue.forget(key)
      setDraft(cloneValues(values[selectedId] ?? {}))
    }
    inReviewEdit.reset()
  }

  function changeDraft(next: FormValues) {
    if (!selected) return

    inReviewEdit.intercept(selected.id, selected.draft_state === "in_review", next, setDraft)
  }

  async function add() {
    if (pending) return

    setBusy("create")

    const result = await trackResult(
      createContentRecord({
        collection: "faqs",
        data: { collection: "faqs", question: "Untitled FAQ", answer: "Not set" },
        path: "/faqs",
      }),
      { pending: "Creating FAQ…", success: "FAQ created" },
    )

    setBusy(null)

    if (!result.ok) return

    const { record, values: created } = result.data
    confirmed.current[record.id] = cloneValues(created)

    setRecords((current) => [...current, record])
    setValues((current) => ({ ...current, [record.id]: created }))
    setSelectedId(record.id)
    setDraft(cloneValues(created))
  }

  function save(): Promise<boolean> {
    if (!selected || pending) return Promise.resolve(false)

    const snapshot = cloneValues(draft)
    const id = selected.id

    setValues((current) => ({ ...current, [id]: cloneValues(snapshot) }))

    return queue.enqueue({
      key: saveKey("faqs", id),
      subject: "FAQ",
      payload: snapshot,
      expectedVersionId: selected.draft_version_id,
      run: (expectedVersionId) =>
        saveContentDraft({
          collection: "faqs",
          id,
          data: snapshot,
          expectedVersionId,
          path: "/faqs",
          record: selected,
        }),
    })
  }

  useSaveEvents((event) => {
    const { collection, id } = parseSaveKey(event.key)
    if (collection !== "faqs") return

    if (event.type === "failure") {
      setValues((current) => ({
        ...current,
        [id]: cloneValues(confirmed.current[id] ?? {}),
      }))
      return
    }

    if (!("draft_version_id" in event.result)) return

    const result = event.result
    confirmed.current[id] = cloneValues(event.payload)
    inReviewEdit.reset()
    setRecords((current) => current.map((entry) => (entry.id === id ? result : entry)))
    if (event.final) {
      setValues((current) => ({ ...current, [id]: cloneValues(event.payload) }))
    }
  })

  async function submit(id: string) {
    if (pending) return
    if (!(await queue.settle(saveKey("faqs", id)))) return

    setBusy("submit")

    const result = await trackResult(
      submitContentRecord({ collection: "faqs", id, path: "/faqs" }),
      { pending: "Sending FAQ for review…", success: "FAQ sent for review" },
    )

    setBusy(null)

    if (!result.ok) return

    setRecords((current) => current.map((entry) => (entry.id === id ? result.data : entry)))
  }

  async function publish(id: string) {
    if (pending) return
    if (!(await queue.settle(saveKey("faqs", id)))) return

    setBusy("publish")

    const result = await trackResult(
      publishContentRecord({ collection: "faqs", id, path: "/faqs" }),
      { pending: "Publishing FAQ…", success: "FAQ published" },
    )

    setBusy(null)

    if (!result.ok) return

    setRecords((current) => current.map((entry) => (entry.id === id ? result.data : entry)))
  }

  async function unpublish() {
    if (!confirmUnpublish || pending) return

    const id = confirmUnpublish.id
    if (!(await queue.settle(saveKey("faqs", id)))) return
    setBusy("unpublish")

    const result = await trackResult(
      unpublishContentRecord({ collection: "faqs", id, path: "/faqs" }),
      { pending: "Unpublishing FAQ…", success: "FAQ unpublished" },
    )

    setBusy(null)
    setConfirmUnpublish(null)

    if (!result.ok) return

    confirmed.current[id] = cloneValues(result.data.values)
    queue.forget(saveKey("faqs", id))
    setRecords((current) => current.map((entry) => (entry.id === id ? result.data.record : entry)))
    setValues((current) => ({ ...current, [id]: result.data.values }))
    if (selectedId === id) setDraft(cloneValues(result.data.values))
  }

  async function remove() {
    if (!confirmDelete || pending) return

    const id = confirmDelete.id
    if (!(await queue.settle(saveKey("faqs", id)))) return
    setBusy("delete")

    const result = await trackResult(
      deleteContentRecord({ collection: "faqs", id, path: "/faqs" }),
      { pending: "Deleting FAQ…", success: "FAQ deleted" },
    )

    setBusy(null)
    setConfirmDelete(null)

    if (!result.ok) return

    delete confirmed.current[id]
    queue.forget(saveKey("faqs", id))
    setRecords((current) => current.filter((entry) => entry.id !== id))
    setValues((current) => without(current, id))
    if (selectedId === id) closeFaq()
  }

  async function persistOrder(next: ContentRecord[], previous: ContentRecord[]) {
    setBusy("reorder")

    const result = await trackResult(
      reorderContentRecords({
        collection: "faqs",
        ids: next.map((record) => record.id),
        path: "/faqs",
      }),
      { pending: "Saving order…", success: "Order saved" },
    )

    setBusy(null)

    if (!result.ok) setRecords(previous)
  }

  async function move(record: ContentRecord, direction: -1 | 1) {
    if (pending) return

    const index = visibleIds.indexOf(record.id)
    const neighbourId = visibleIds[index + direction]

    if (!neighbourId) return

    const from = records.findIndex((entry) => entry.id === record.id)
    const to = records.findIndex((entry) => entry.id === neighbourId)

    if (from === -1 || to === -1) return

    const previous = records
    const next = arrayMove(records, from, to)

    setRecords(next)
    await persistOrder(next, previous)
  }

  function handleDragStart(event: DragStartEvent) {
    setDraggingId(String(event.active.id))
    suppressClick.current = true
  }

  function handleDragOver(event: DragOverEvent) {
    const next = event.over ? String(event.over.id) : null
    setOverId((current) => (current === next ? current : next))
  }

  function handleDragCancel() {
    setDraggingId(null)
    setOverId(null)
    suppressClick.current = false
  }

  async function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null)
    setOverId(null)
    window.setTimeout(() => {
      suppressClick.current = false
    }, 0)

    const { active, over } = event

    if (!over || active.id === over.id) return

    const from = records.findIndex((record) => record.id === active.id)
    const to = records.findIndex((record) => record.id === over.id)

    if (from === -1 || to === -1) return

    const previous = records
    const next = arrayMove(records, from, to)

    setRecords(next)
    setSettling(true)
    await persistOrder(next, previous)
    setSettling(false)
  }

  async function openHistory(record: ContentRecord) {
    setHistoryFor(record)
    setHistoryOpen(true)
    setVersions([])
    setVersionsError(null)
    setVersionsLoading(true)

    const result = await loadContentVersions({ collection: "faqs", id: record.id })

    setVersionsLoading(false)

    if (!result.ok) {
      setVersionsError(result.message)
      return
    }

    setVersions(result.data)
  }

  function openVersion(versionId: string) {
    setHistoryOpen(false)
    void versionSnapshot.open(versionId)
  }

  function backFromVersion() {
    versionSnapshot.close()
    setHistoryOpen(true)
  }

  async function restore(versionId: string) {
    if (!historyFor || pending) return
    const key = saveKey("faqs", historyFor.id)
    if (!(await queue.settle(key))) return

    setBusy("restore")

    const result = await trackResult(
      rollbackContentRecord({
        collection: "faqs",
        id: historyFor.id,
        versionId,
        path: "/faqs",
      }),
      { pending: "Restoring version…", success: "Version restored" },
    )

    setBusy(null)

    if (!result.ok) return

    const { record: next, values: nextValues } = result.data

    confirmed.current[next.id] = cloneValues(nextValues)
    queue.forget(key)
    setRecords((current) => current.map((entry) => (entry.id === next.id ? next : entry)))
    setValues((current) => ({ ...current, [next.id]: nextValues }))
    if (selectedId === next.id) setDraft(cloneValues(nextValues))
    setHistoryOpen(false)
  }

  function stateAction(record: ContentRecord, disabled = false): ReactNode {
    const current = contentState(record)
    const blocked = disabled || pending
    const title = disabled ? "Save or discard your changes first" : undefined

    if (isAdmin && current !== "published") {
      return (
        <Button
          type="button"
          variant="success"
          size="sm"
          disabled={blocked}
          title={title}
          onClick={() => publish(record.id)}
        >
          <Globe2 aria-hidden="true" className="size-4" />
          Publish
        </Button>
      )
    }

    if (isAdmin && record.published_version_id !== null) {
      return (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={blocked}
          title={title}
          onClick={() => setConfirmUnpublish(record)}
        >
          <EyeOff aria-hidden="true" className="size-4" />
          Unpublish
        </Button>
      )
    }

    if (!isAdmin && current !== "published" && record.draft_state !== "in_review") {
      return (
        <Button
          type="button"
          variant="warning"
          size="sm"
          disabled={blocked}
          title={title}
          onClick={() => submit(record.id)}
        >
          <Send aria-hidden="true" className="size-4" />
          Submit
        </Button>
      )
    }

    return null
  }

  function overflowMenu(record: ContentRecord, disabled = false): ReactNode {
    const canDelete = isAdmin && record.published_version_id === null
    const index = visibleIds.indexOf(record.id)
    const canMoveUp = isAdmin && index > 0
    const canMoveDown = isAdmin && index >= 0 && index < visibleIds.length - 1
    const blocked = disabled || pending

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              disabled={blocked}
              aria-label={`More actions for ${asString(entryOf(record.id).question) || "this FAQ"}`}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-background transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
            >
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {isAdmin ? (
              <DropdownMenuItem disabled={blocked || !canMoveUp} onClick={() => move(record, -1)}>
                <ArrowUp aria-hidden="true" className="size-4" />
                Move up
              </DropdownMenuItem>
            ) : null}
            {isAdmin ? (
              <DropdownMenuItem disabled={blocked || !canMoveDown} onClick={() => move(record, 1)}>
                <ArrowDown aria-hidden="true" className="size-4" />
                Move down
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem disabled={blocked} onClick={() => openHistory(record)}>
              <History aria-hidden="true" className="size-4" />
              Version history
            </DropdownMenuItem>
            {canDelete ? (
              <DropdownMenuItem
                variant="destructive"
                disabled={blocked}
                onClick={() => setConfirmDelete(record)}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Delete
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  function rowActions(record: ContentRecord): ReactNode {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => openFaq(record.id)}
        >
          <Pencil aria-hidden="true" className="size-4" />
          Edit
        </Button>
        {stateAction(record)}
        {overflowMenu(record)}
      </>
    )
  }

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="FAQs"
        description="The FAQs shown in the landing page FAQ section. Only published ones appear on the site."
        actions={
          <Button
            type="button"
            data-new-record=""
            aria-keyshortcuts="Shift+N"
            disabled={pending}
            onClick={add}
          >
            <Plus aria-hidden="true" className="size-4" />
            {busy === "create" ? "Creating…" : "New FAQ"}
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <SearchInput
            value={query}
            label="Search FAQs"
            className="max-w-xs min-w-0"
            onChange={setQuery}
          />
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((filter) => (
              <FilterPill
                key={filter.value}
                active={state === filter.value}
                layoutId="faq-state-pill"
                reduceMotion={reduceMotion}
                count={counts[filter.value]}
                onClick={() => setState(filter.value)}
              >
                {filter.label}
              </FilterPill>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {records.length} {records.length === 1 ? "FAQ" : "FAQs"} · {counts.published} published
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={records.length === 0 ? MessageCircleQuestion : SearchX}
          tone={records.length === 0 ? "info" : "neutral"}
          title={records.length === 0 ? "No FAQs yet" : "Nothing matches that search"}
          description={
            records.length === 0
              ? "Add the first FAQ, then publish it to show it on the landing page."
              : "Try another word, or clear the search and status filter."
          }
          className="mt-8"
          action={
            records.length === 0 ? (
              <Button
                type="button"
                data-new-record=""
                aria-keyshortcuts="Shift+N"
                disabled={pending}
                onClick={add}
              >
                <Plus aria-hidden="true" className="size-4" />
                New FAQ
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQuery("")
                  setState("all")
                }}
              >
                <X aria-hidden="true" className="size-4" />
                Clear search and filter
              </Button>
            )
          }
        />
      ) : (
        <DndContext
          id="faq-order"
          sensors={sensors}
          modifiers={dragModifiers}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragCancel={handleDragCancel}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={visibleIds} strategy={verticalListSortingStrategy}>
            <div ref={setListRef}>
              <AnimatedList
                items={visible}
                getKey={(record) => record.id}
                animateLayout={draggingId === null && !settling}
                className="mt-6 flex flex-col gap-2"
              >
                {(record) => {
                  const current = contentState(record)
                  const entry = entryOf(record.id)

                  return (
                    <FaqRow
                      id={record.id}
                      question={asString(entry.question) || "Untitled FAQ"}
                      answer={asString(entry.answer)}
                      revision={record.revision}
                      updatedBy={record.updatedBy}
                      updatedAt={record.updatedAt}
                      stateLabel={contentStateLabel(current)}
                      tone={CONTENT_STATE_TONES[current]}
                      reorderable={reorderable}
                      pending={pending}
                      isDropTarget={overId === record.id && draggingId !== record.id}
                      onOpen={() => openFaq(record.id)}
                      onHistory={() => openHistory(record)}
                      suppressClick={suppressClick}
                      actions={rowActions(record)}
                    />
                  )
                }}
              </AnimatedList>
            </div>
          </SortableContext>
        </DndContext>
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) requestClose()
        }}
      >
        <SheetContent
          initialFocus={sheetBodyRef}
          className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[560px]"
        >
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle className="truncate pr-8">
                  {asString(draft.question) || "Untitled FAQ"}
                </SheetTitle>
                <SheetDescription>
                  <RevisionHistoryButton
                    revision={selected.revision}
                    updatedBy={selected.updatedBy}
                    updatedAt={selected.updatedAt}
                    disabled={pending || draftDirty}
                    onClick={() => openHistory(selected)}
                  />
                </SheetDescription>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Chip tone={CONTENT_STATE_TONES[contentState(selected)]} dot>
                    {contentStateLabel(contentState(selected))}
                  </Chip>
                  <span className="text-sm text-muted-foreground">
                    {STATE_NOTES[contentState(selected)]}
                  </span>
                </div>
              </SheetHeader>

              <div
                ref={sheetBodyRef}
                tabIndex={-1}
                className="min-h-0 flex-1 overflow-y-auto outline-none"
              >
                <DetailSection description={SHEET_GROUP?.description}>
                  <div className="grid gap-5">
                    {SHEET_FIELDS.map((field) => (
                      <FieldRenderer
                        key={field.name}
                        field={field}
                        value={getFieldValue(draft, field.name)}
                        idPrefix={`faq-${selected.id}`}
                        onChange={(next) => changeDraft(setFieldValue(draft, field.name, next))}
                      />
                    ))}
                  </div>
                </DetailSection>
              </div>

              <SheetFooter>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {stateAction(selected, draftDirty)}
                    {overflowMenu(selected, draftDirty)}
                  </div>
                  <div className="flex items-center gap-2">
                    <EditorActionBar
                      dirty={draftDirty}
                      pending={pending}
                      saving={false}
                      onDiscard={discard}
                      onSave={() => void save()}
                    />
                  </div>
                </div>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmUnpublish !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmUnpublish(null)
        }}
        title="Unpublish this FAQ?"
        description="It leaves the landing page FAQ section until you publish it again. A draft copy is kept."
        confirmLabel="Unpublish FAQ"
        pendingLabel="Unpublishing…"
        pending={pending}
        confirmIcon={EyeOff}
        onConfirm={unpublish}
      />

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmDelete(null)
        }}
        title="Delete this FAQ?"
        description="It is removed for good. An FAQ that has been published cannot be deleted; unpublish it first."
        confirmLabel="Delete FAQ"
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={remove}
      />

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Discard unsaved changes?"
        description="Your changes to this FAQ have not been saved."
        confirmLabel="Discard changes"
        confirmIcon={Undo2}
        onConfirm={() => {
          setConfirmClose(false)
          closeFaq()
        }}
      />

      <InReviewEditDialog
        open={inReviewEdit.open}
        onOpenChange={(next) => {
          if (!next) inReviewEdit.cancel()
        }}
        onContinue={inReviewEdit.continueEditing}
      />

      <UnsavedChangesGuard
        dirty={draftDirty}
        onSave={() => {
          void save()
          return Promise.resolve(true)
        }}
      />

      <Dialog
        open={historyOpen}
        onOpenChange={(next) => {
          if (!next) setHistoryOpen(false)
        }}
      >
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
              loading={versionsLoading}
              error={versionsError}
              publishedVersionId={historyFor?.published_version_id ?? null}
              draftVersionId={historyFor?.draft_version_id ?? null}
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

      <VersionSnapshotDialog
        version={versionSnapshot.version}
        previous={versionSnapshot.previous}
        loading={versionSnapshot.loading}
        error={versionSnapshot.error}
        groups={FAQ_FIELDS}
        idPrefix="faq-version"
        onClose={versionSnapshot.close}
        onBack={backFromVersion}
        publishedVersionId={historyFor?.published_version_id ?? null}
        draftVersionId={historyFor?.draft_version_id ?? null}
      />
    </div>
  )
}
