"use client"

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  Clock,
  Download,
  GripVertical,
  Mail,
  Save,
  Send,
  StickyNote,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { Chip } from "@/components/shared/chip"
import { DatePicker } from "@/components/shared/date-picker"
import { DateRangePicker } from "@/components/shared/date-range-picker"
import {
  DetailHeader,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWell,
} from "@/components/shared/detail-panel"
import { DirtyField } from "@/components/shared/dirty-field"
import { EmptyState } from "@/components/shared/empty-state"
import { InlineAlert } from "@/components/shared/inline-alert"
import { PageHeader } from "@/components/shared/page-header"
import { PersonAvatar } from "@/components/shared/person-avatar"
import { SearchInput } from "@/components/shared/search-input"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Sheet, SheetContent, SheetFooter } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useActionToast } from "@/hooks/use-action-toast"
import {
  addEnquiryNoteAction,
  loadEnquiryPage,
  removeEnquiry,
  saveEnquiry,
} from "@/lib/actions/enquiries"
import { unwrapResult } from "@/lib/actions/result"
import { queryKeys } from "@/lib/api/query-keys"
import type { EnquiryDetail, EnquiryStatus } from "@/lib/api/types"
import type { Tone } from "@/lib/tone"
import { toneText, toneWash } from "@/lib/tone"
import { formatDateTime, formatUpdated, timeOptions } from "@/lib/time"
import { cn } from "@/lib/utils"

const STATUSES: readonly EnquiryStatus[] = ["New", "In progress", "Closed"]

const STATUS_TONES: Record<EnquiryStatus, Tone> = {
  New: "warning",
  "In progress": "info",
  Closed: "neutral",
}

const STATUS_HINTS: Record<EnquiryStatus, string> = {
  New: "Waiting to be picked up",
  "In progress": "Being handled",
  Closed: "Finished",
}

function toLocalInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 16) : ""
}

type Draft = { status: EnquiryStatus; first_replied_at: string }

/** One cursor page of enquiries, matching the loader action's return shape. */
type EnquiryPage = { items: EnquiryDetail[]; nextCursor: string | null }

function toDraft(record: EnquiryDetail): Draft {
  return {
    status: record.status,
    first_replied_at: toLocalInput(record.first_replied_at),
  }
}

/** Read one enquiry from the cached pages by id. */
function findRecord(
  queryClient: QueryClient,
  key: readonly unknown[],
  id: string,
): EnquiryDetail | undefined {
  return queryClient
    .getQueryData<InfiniteData<EnquiryPage, string | null>>(key)
    ?.pages.flatMap((page) => page.items)
    .find((record) => record.id === id)
}

function EnquiryCardBody({
  record,
  onOpen,
  overlay = false,
}: {
  record: EnquiryDetail
  onOpen: () => void
  overlay?: boolean
}) {
  const notes = record.notes?.length ?? 0

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative block w-full cursor-pointer border border-border p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
    >
      <span className={cn("flex items-start gap-3", !overlay && "pr-20")}>
        <PersonAvatar name={record.name} size="lg" className="mt-0.5" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{record.name}</span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">
            {record.company ?? record.email}
          </span>
        </span>
      </span>

      <span className="mt-3 line-clamp-2 text-sm text-pretty text-muted-foreground">
        {record.message}
      </span>

      <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1 text-info">
          <Clock aria-hidden="true" className="size-3.5" />
          <span className="text-muted-foreground">{formatUpdated(record.created_at)}</span>
        </span>
        <span className="inline-flex min-w-0 items-center gap-1 text-violet">
          <Mail aria-hidden="true" className="size-3.5" />
          <span className="truncate text-muted-foreground">{record.email}</span>
        </span>
      </span>

      <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-3 text-xs">
        <span className="truncate text-muted-foreground">{record.service_label}</span>
        <span
          className={cn(
            "inline-flex items-center gap-1",
            notes > 0 ? "text-warning" : "text-muted-foreground",
          )}
        >
          <StickyNote aria-hidden="true" className="size-3.5" />
          <span className="text-muted-foreground">{notes === 1 ? "1 note" : `${notes} notes`}</span>
        </span>
        <span
          className={cn(
            "ml-auto whitespace-nowrap",
            record.first_replied_at ? "text-success" : "text-warning",
          )}
        >
          {record.first_replied_at
            ? `Replied ${formatUpdated(record.first_replied_at)}`
            : "Not replied"}
        </span>
      </span>
    </button>
  )
}

function EnquiryCard({
  record,
  pending,
  reduceMotion,
  onOpen,
  onDelete,
}: {
  record: EnquiryDetail
  pending: boolean
  reduceMotion: boolean
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: record.id,
    disabled: pending,
  })

  return (
    <div ref={setNodeRef} className={cn(isDragging && "opacity-40")} {...listeners}>
      <motion.article
        layout={!reduceMotion}
        initial={reduceMotion ? false : { opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
        transition={{
          duration: reduceMotion ? 0.12 : 0.2,
          ease: reduceMotion ? "easeOut" : [0.16, 1, 0.3, 1],
        }}
        className="group/card relative overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border/60 transition-shadow hover:shadow-card"
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-linear-to-b to-transparent",
            toneWash[STATUS_TONES[record.status]],
          )}
        />
        <EnquiryCardBody record={record} onOpen={() => onOpen(record.id)} />

        <div className="absolute top-2 right-2 flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete enquiry from ${record.name}`}
            title="Delete"
            disabled={pending}
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 lg:opacity-0 lg:group-hover/card:opacity-100"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onDelete(record.id)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            disabled={pending}
            aria-label={`Drag ${record.name} to another status`}
            title="Drag to change status"
            className="grid size-8 cursor-grab touch-none place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GripVertical aria-hidden="true" className="size-4" />
          </button>
        </div>
      </motion.article>
    </div>
  )
}

function EnquiryColumn({
  status,
  records,
  pending,
  reduceMotion,
  onOpen,
  onDelete,
}: {
  status: EnquiryStatus
  records: EnquiryDetail[]
  pending: boolean
  reduceMotion: boolean
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { status },
  })

  return (
    <section
      aria-label={status}
      className="flex min-h-[22rem] flex-col rounded-3xl border border-border/60 bg-card/60 p-2.5"
    >
      <header className="flex items-center justify-between gap-2 px-2 py-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn("size-2.5 rounded-full bg-current", toneText[STATUS_TONES[status]])}
          />
          <h2 className="text-[15px] font-semibold">{status}</h2>
        </div>
        <span className="rounded-full bg-card px-2.5 py-0.5 text-sm text-muted-foreground tabular-nums shadow-sm">
          {records.length}
        </span>
      </header>
      <p className="-mt-1 px-2 pb-2 text-xs text-muted-foreground">{STATUS_HINTS[status]}</p>

      <div
        ref={setNodeRef}
        className={cn(
          "flex flex-1 flex-col gap-2 rounded-2xl p-1 transition-colors",
          isOver && "bg-primary/5 ring-2 ring-primary/25",
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {records.map((record) => (
            <EnquiryCard
              key={record.id}
              record={record}
              pending={pending}
              reduceMotion={reduceMotion}
              onOpen={onOpen}
              onDelete={onDelete}
            />
          ))}
        </AnimatePresence>

        {records.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {isOver ? "Drop here" : "No enquiries"}
          </p>
        ) : null}
      </div>
    </section>
  )
}

export function EnquiriesScreen({
  initialRecords,
  initialCursor,
  initialRecordId = null,
}: {
  initialRecords: EnquiryDetail[]
  initialCursor: string | null
  initialRecordId?: string | null
}) {
  const queryClient = useQueryClient()
  const { track, trackResult } = useActionToast()
  const [activeId, setActiveId] = useState<string | null>(initialRecordId)
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(initialRecords.map((record) => [record.id, toDraft(record)])),
  )
  const [saved, setSaved] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(initialRecords.map((record) => [record.id, toDraft(record)])),
  )
  const [query, setQuery] = useState("")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [filters, setFilters] = useState<{ q: string; from: string; to: string }>({
    q: "",
    from: "",
    to: "",
  })
  const [noteDraft, setNoteDraft] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const searchTimer = useRef<number | null>(null)

  // Clear a pending search debounce on unmount so it cannot fire late.
  useEffect(
    () => () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current)
    },
    [],
  )

  const reduceMotion = useReducedMotion() ?? false
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  )

  const queryKey = useMemo(() => queryKeys.enquiries.list(filters), [filters])
  const filterless = !filters.q && !filters.from && !filters.to

  const { data, error, isFetchingNextPage, isPlaceholderData, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey,
      queryFn: async ({ pageParam }) =>
        unwrapResult(
          await loadEnquiryPage({
            q: filters.q.trim() || undefined,
            from: filters.from || undefined,
            to: filters.to || undefined,
            cursor: pageParam,
          }),
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      initialData: filterless
        ? { pages: [{ items: initialRecords, nextCursor: initialCursor }], pageParams: [null] }
        : undefined,
      placeholderData: keepPreviousData,
      // Refresh when the user returns to the tab. A polling interval is avoided:
      // an infinite-query refetch re-fetches every loaded page, and a first-page
      // only refresh would drop the older loaded pages.
      refetchOnWindowFocus: true,
    })

  const records = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data])
  // Dim only while a filter change shows the previous page's placeholder, never
  // for a background refresh (window focus).
  const refreshing = isPlaceholderData
  const loadingMore = isFetchingNextPage
  const loadError = error ? error.message : null

  /** Patch the cached pages in place; every mutation writes here instead of local state. */
  const setRecords = useCallback(
    (updater: (records: EnquiryDetail[]) => EnquiryDetail[]) => {
      queryClient.setQueryData<InfiniteData<EnquiryPage, string | null>>(queryKey, (old) => {
        if (!old) return old

        const byId = new Map(
          updater(old.pages.flatMap((page) => page.items)).map((record) => [record.id, record]),
        )

        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items
              .map((item) => byId.get(item.id))
              .filter((item): item is EnquiryDetail => item !== undefined),
          })),
        }
      })
    },
    [queryClient, queryKey],
  )

  const active = records.find((record) => record.id === activeId)
  const liveDraft = active ? toDraft(active) : undefined
  const storedDraft = active ? (drafts[active.id] ?? liveDraft) : undefined
  const storedSaved = active ? (saved[active.id] ?? liveDraft) : undefined
  // Keep the stored draft only while it has unsaved edits; otherwise read the
  // live record, so a refetch shows another admin's change instead of a stale copy.
  const statusDirty = Boolean(active) && storedDraft?.status !== storedSaved?.status
  const repliedDirty =
    Boolean(active) && storedDraft?.first_replied_at !== storedSaved?.first_replied_at
  const dirty = statusDirty || repliedDirty
  const anyDirty = records.some((record) => {
    const storedDraftFor = drafts[record.id] ?? toDraft(record)
    const savedDraftFor = saved[record.id] ?? toDraft(record)
    return (
      storedDraftFor.status !== savedDraftFor.status ||
      storedDraftFor.first_replied_at !== savedDraftFor.first_replied_at
    )
  })
  const draft = dirty ? storedDraft : liveDraft
  const [repliedDate = "", repliedTime = ""] = (draft?.first_replied_at ?? "")
    .slice(0, 16)
    .split("T")
  const dragging = records.find((record) => record.id === draggingId)
  const filtersActive = query.trim().length > 0 || fromDate.length > 0 || toDate.length > 0

  function changeQuery(value: string) {
    setQuery(value)

    if (searchTimer.current) window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => {
      // Read the latest date range so a date picked during the debounce is kept.
      setFilters((current) => ({ ...current, q: value }))
    }, 250)
  }

  function changeDateRange(next: { from: string; to: string }) {
    setFromDate(next.from)
    setToDate(next.to)
    setFilters({ q: query, from: next.from, to: next.to })
  }

  function open(id: string) {
    setActiveId(id)
    setNoteDraft("")
  }

  function clearFilters() {
    if (searchTimer.current) window.clearTimeout(searchTimer.current)
    setQuery("")
    setFromDate("")
    setToDate("")
    setFilters({ q: "", from: "", to: "" })
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!active || !draft) throw new Error("Nothing to save.")

      const { id, name } = active
      const savedDraft = { ...draft }
      const data = unwrapResult(
        await trackResult(
          saveEnquiry({
            id,
            patch: {
              status: savedDraft.status,
              first_replied_at: savedDraft.first_replied_at
                ? new Date(savedDraft.first_replied_at).toISOString()
                : null,
            },
            path: "/enquiries",
          }),
          { pending: `Saving enquiry from ${name}…`, success: `Enquiry from ${name} saved` },
        ),
      )

      return { data, savedDraft }
    },
    onSuccess: ({ data, savedDraft }) => {
      setRecords((current) => current.map((record) => (record.id === data.id ? data : record)))
      setSaved((current) => ({ ...current, [data.id]: savedDraft }))
    },
  })

  const noteMutation = useMutation({
    mutationFn: async () => {
      if (!active) throw new Error("No enquiry is open.")

      const { id, name } = active
      const note = unwrapResult(
        await trackResult(
          addEnquiryNoteAction({ id, body: noteDraft.trim(), path: "/enquiries" }),
          { pending: `Adding note to ${name}…`, success: `Note added to ${name}` },
        ),
      )

      return { id, note }
    },
    onSuccess: ({ id, note }) => {
      setRecords((current) =>
        current.map((record) =>
          record.id === id ? { ...record, notes: [...(record.notes ?? []), note] } : record,
        ),
      )
      setNoteDraft("")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (input: { id: string; name: string }) => {
      const { id, name } = input

      unwrapResult(
        await trackResult(removeEnquiry({ id, path: "/enquiries" }), {
          pending: `Deleting enquiry from ${name}…`,
          success: `Enquiry from ${name} deleted`,
        }),
      )

      return id
    },
    onMutate: async ({ id }: { id: string; name: string }) => {
      const key = queryKey
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<InfiniteData<EnquiryPage, string | null>>(key)
      setRecords((current) => current.filter((record) => record.id !== id))

      return { key, previous }
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
    },
  })

  const statusMutation = useMutation({
    mutationFn: async (input: { id: string; name: string; status: EnquiryStatus }) =>
      unwrapResult(
        await trackResult(
          saveEnquiry({ id: input.id, patch: { status: input.status }, path: "/enquiries" }),
          { pending: `Moving ${input.name}…`, success: `${input.name} moved to ${input.status}` },
        ),
      ),
    onMutate: async (input: { id: string; name: string; status: EnquiryStatus }) => {
      const key = queryKey
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<InfiniteData<EnquiryPage, string | null>>(key)
      const record = findRecord(queryClient, key, input.id)

      setRecords((current) =>
        current.map((entry) =>
          entry.id === input.id ? { ...entry, status: input.status } : entry,
        ),
      )

      if (record) {
        setDrafts((current) => ({
          ...current,
          [input.id]: { ...(current[input.id] ?? toDraft(record)), status: input.status },
        }))
        setSaved((current) => ({
          ...current,
          [input.id]: { ...(current[input.id] ?? toDraft(record)), status: input.status },
        }))
      }

      return { key, previous, record }
    },
    onError: (_error, input, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
      if (context?.record) {
        const restored = toDraft(context.record)
        setDrafts((current) => ({ ...current, [input.id]: restored }))
        setSaved((current) => ({ ...current, [input.id]: restored }))
      }
    },
    onSuccess: (data) => {
      setRecords((current) => current.map((record) => (record.id === data.id ? data : record)))
    },
  })

  const pending =
    saveMutation.isPending ||
    noteMutation.isPending ||
    deleteMutation.isPending ||
    statusMutation.isPending

  function save() {
    if (!active || !draft || pending) return
    saveMutation.mutate()
  }

  /**
   * Persist every dirty enquiry, for the unsaved-changes guard: its Save must
   * not write only the open enquiry and lose the others' edits.
   */
  async function saveAll(): Promise<boolean> {
    if (pending) return false

    const jobs = records.filter((record) => {
      const storedDraftFor = drafts[record.id] ?? toDraft(record)
      const savedDraftFor = saved[record.id] ?? toDraft(record)
      return (
        storedDraftFor.status !== savedDraftFor.status ||
        storedDraftFor.first_replied_at !== savedDraftFor.first_replied_at
      )
    })

    if (jobs.length === 0) return true

    try {
      const results = await track(
        Promise.all(
          jobs.map((record) => {
            const stored = drafts[record.id] ?? toDraft(record)
            return saveEnquiry({
              id: record.id,
              patch: {
                status: stored.status,
                first_replied_at: stored.first_replied_at
                  ? new Date(stored.first_replied_at).toISOString()
                  : null,
              },
              path: "/enquiries",
            })
          }),
        ).then((results) => {
          const failure = results.find((result) => !result.ok)
          if (failure && !failure.ok) throw new Error(failure.message)
          return results
        }),
        {
          pending: jobs.length > 1 ? "Saving enquiries…" : "Saving enquiry…",
          success: "Changes saved",
        },
      )

      results.forEach((result) => {
        if (!result.ok) return
        setRecords((current) =>
          current.map((record) => (record.id === result.data.id ? result.data : record)),
        )
      })
      setSaved((current) => {
        const next = { ...current }
        jobs.forEach((record) => {
          next[record.id] = { ...(drafts[record.id] ?? toDraft(record)) }
        })
        return next
      })

      return true
    } catch {
      return false
    }
  }

  function discard() {
    if (!active) return
    setDrafts((current) => ({
      ...current,
      [active.id]: { ...(saved[active.id] ?? toDraft(active)) },
    }))
  }

  function remove() {
    if (!deleteTarget || pending) return

    const id = deleteTarget
    const name = findRecord(queryClient, queryKey, id)?.name ?? "Enquiry"
    setDeleteTarget(null)
    if (active?.id === id) setActiveId(null)
    deleteMutation.mutate({ id, name })
  }

  function addNote() {
    if (!active || noteDraft.trim().length === 0 || pending) return
    noteMutation.mutate()
  }

  /** Move a card between columns; the cache is patched at once and rolled back on rejection. */
  function changeStatus(id: string, status: EnquiryStatus) {
    if (pending) return

    const record = records.find((entry) => entry.id === id)
    if (!record || record.status === status) return

    statusMutation.mutate({ id, status, name: record.name })
  }

  function handleDragStart(event: DragStartEvent) {
    setDraggingId(String(event.active.id))
  }

  function handleDragCancel() {
    setDraggingId(null)
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggingId(null)

    const { active: dragged, over } = event
    if (!over) return

    const status = over.data.current?.status as EnquiryStatus | undefined
    if (!status || !STATUSES.includes(status)) return

    changeStatus(String(dragged.id), status)
  }

  const exportParams = new URLSearchParams()

  if (query.trim()) exportParams.set("q", query.trim())
  if (fromDate) exportParams.set("from", fromDate)
  if (toDate) exportParams.set("to", toDate)

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Enquiries"
        description="Messages from the public site. Drag a card to change its status, or open it to reply."
        actions={
          <Button
            type="button"
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={`/api/admin/enquiries/export${exportParams.size > 0 ? `?${exportParams.toString()}` : ""}`}
                download
              />
            }
          >
            <Download aria-hidden="true" className="size-4" />
            Export CSV
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <SearchInput
          value={query}
          label="Search enquiries"
          placeholder="Search name, email or company"
          className="max-w-xs min-w-0"
          onChange={changeQuery}
        />
        <DateRangePicker
          value={{ from: fromDate, to: toDate }}
          onChange={changeDateRange}
          placeholder="Received between"
          aria-label="Filter by received date"
          title="Filter by received date"
          className="w-[240px]"
        />
        {filtersActive ? (
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
            <X aria-hidden="true" className="size-4" />
            Clear filters
          </Button>
        ) : null}
      </div>

      {loadError ? <InlineAlert className="mt-4">{loadError}</InlineAlert> : null}

      {records.length === 0 ? (
        filtersActive ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-4 py-3">
            <p className="text-sm text-pretty text-muted-foreground">
              No enquiries match these filters.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              <X aria-hidden="true" className="size-4" />
              Clear filters
            </Button>
          </div>
        ) : (
          <EmptyState
            icon={Mail}
            tone="info"
            title="No enquiries yet"
            description="Messages sent through the public contact form appear here."
            className="mt-6"
          />
        )
      ) : (
        <>
          {/* A stable id keeps dnd-kit's generated aria ids equal on server and client. */}
          <DndContext
            id="enquiry-board"
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragCancel={handleDragCancel}
            onDragEnd={handleDragEnd}
          >
            <div
              aria-busy={refreshing}
              className={cn(
                "mt-6 grid auto-cols-[minmax(19rem,1fr)] grid-flow-col items-start gap-4 overflow-x-auto pb-2 transition-opacity lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-3 lg:overflow-visible",
                refreshing && "opacity-60",
              )}
            >
              {STATUSES.map((status) => (
                <EnquiryColumn
                  key={status}
                  status={status}
                  records={records.filter((record) => record.status === status)}
                  pending={pending || refreshing}
                  reduceMotion={reduceMotion}
                  onOpen={open}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>

            <DragOverlay
              dropAnimation={
                reduceMotion ? null : { duration: 180, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
              }
            >
              {dragging ? (
                <article className="relative rotate-2 overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-border">
                  <EnquiryCardBody record={dragging} onOpen={() => {}} overlay />
                </article>
              ) : null}
            </DragOverlay>
          </DndContext>

          {hasNextPage ? (
            <div className="mt-2 flex justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={loadingMore || refreshing}
                onClick={() => void fetchNextPage()}
              >
                {loadingMore ? "Loading…" : "Load more enquiries"}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Sheet
        open={Boolean(active)}
        onOpenChange={(next) => {
          if (!next) setActiveId(null)
        }}
      >
        <SheetContent className="overflow-hidden data-[side=right]:sm:max-w-[560px]">
          {active && draft ? (
            <>
              <DetailHeader
                media={<PersonAvatar name={active.name} size="lg" />}
                title={active.name}
                subtitle={
                  <>
                    {[active.company, active.service_label].filter(Boolean).join(" · ")} · Received{" "}
                    {formatDateTime(active.created_at)}
                  </>
                }
                chips={
                  <>
                    <Chip tone={STATUS_TONES[draft.status]} dot>
                      {draft.status}
                    </Chip>
                    <Chip tone={draft.first_replied_at ? "success" : "warning"} dot>
                      {draft.first_replied_at ? "Replied" : "Not replied"}
                    </Chip>
                  </>
                }
              />

              <div className="min-h-0 flex-1 overflow-y-auto">
                <DetailSection title="Message">
                  <DetailWell>{active.message}</DetailWell>
                </DetailSection>

                <DetailSection title="Details">
                  <DetailRows>
                    <DetailRow label="Email">
                      <a
                        href={`mailto:${active.email}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {active.email}
                      </a>
                    </DetailRow>
                    <DetailRow label="Company">{active.company || "—"}</DetailRow>
                    <DetailRow label="Service">{active.service_label}</DetailRow>
                    <DetailRow label="Source">{active.source_page || "—"}</DetailRow>
                    <DetailRow label="Notice">{active.consent_notice_version_label}</DetailRow>
                  </DetailRows>
                </DetailSection>

                <DetailSection title="Triage">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DirtyField dirty={statusDirty}>
                      <div className="grid gap-1.5 text-sm font-medium">
                        <span id="enquiry-status-label">Status</span>
                        <Select
                          value={draft.status}
                          onValueChange={(next) => {
                            if (!next) return

                            setDrafts((current) => ({
                              ...current,
                              [active.id]: { ...draft, status: next },
                            }))
                          }}
                        >
                          <SelectTrigger aria-labelledby="enquiry-status-label" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </DirtyField>
                    <DirtyField dirty={repliedDirty}>
                      <div className="grid gap-1.5 text-sm font-medium">
                        <span id="enquiry-replied-label">First replied</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <DatePicker
                            aria-labelledby="enquiry-replied-label"
                            className="min-w-0 flex-1"
                            value={repliedDate}
                            onChange={(date) => {
                              setDrafts((current) => ({
                                ...current,
                                [active.id]: {
                                  ...draft,
                                  first_replied_at: date ? `${date}T${repliedTime || "09:00"}` : "",
                                },
                              }))
                            }}
                          />
                          <Select
                            items={timeOptions(repliedTime)}
                            value={repliedTime || null}
                            disabled={!repliedDate}
                            onValueChange={(next) => {
                              if (!next) return

                              setDrafts((current) => ({
                                ...current,
                                [active.id]: {
                                  ...draft,
                                  first_replied_at: `${repliedDate}T${next}`,
                                },
                              }))
                            }}
                          >
                            <SelectTrigger aria-label="First replied time" className="w-28">
                              <SelectValue placeholder="Time" />
                            </SelectTrigger>
                            <SelectContent>
                              {timeOptions(repliedTime).map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </DirtyField>
                  </div>
                </DetailSection>

                <DetailSection
                  title="Internal notes"
                  description="Append-only and never shown to the visitor."
                >
                  {(active.notes ?? []).length > 0 ? (
                    <ol className="flex flex-col gap-4 border-l border-border pl-4">
                      {(active.notes ?? []).map((note) => (
                        <li key={note.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border ring-4 ring-popover"
                          />
                          <p className="text-[15px] text-pretty">{note.body}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {note.author?.name ?? "System"} · {formatDateTime(note.created_at)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-muted-foreground">No notes yet.</p>
                  )}

                  <div className="mt-4 grid gap-3">
                    <Textarea
                      rows={3}
                      value={noteDraft}
                      aria-label="New note"
                      placeholder="Add a note for the team"
                      onChange={(event) => setNoteDraft(event.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={noteDraft.trim().length === 0 || pending}
                        onClick={addNote}
                      >
                        <Send aria-hidden="true" className="size-4" />
                        Add note
                      </Button>
                    </div>
                  </div>
                </DetailSection>
              </div>

              <SheetFooter>
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={pending}
                    onClick={() => setDeleteTarget(active.id)}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    Delete
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={!dirty || pending}
                      onClick={discard}
                    >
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
                      {pending ? "Saving…" : "Save changes"}
                    </Button>
                  </div>
                </div>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null)
        }}
        title="Delete this enquiry?"
        description="It is removed for good, along with its internal notes. This cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={remove}
      />

      <UnsavedChangesGuard dirty={anyDirty} onSave={saveAll} />
    </div>
  )
}
