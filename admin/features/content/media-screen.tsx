"use client"

import { Check, ExternalLink, Trash2, Upload, X } from "lucide-react"
import NextImage from "next/image"
import { useEffect, useRef, useState, type DragEvent } from "react"
import filePlaceholder from "@/components/icons/file_placeholder.webp"
import imagePlaceholder from "@/components/icons/image_placeholder.webp"
import { useSaveEvents, useSaveQueue } from "@/components/providers/save-queue-provider"
import { useSession } from "@/components/providers/session-provider"
import { useInvalidatePickerRecords } from "@/components/providers/picker-records-provider"
import { AnimatedList } from "@/components/shared/animated-list"
import { Chip } from "@/components/shared/chip"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EditorActionBar } from "@/components/shared/editor-action-bar"
import {
  DetailHeader,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/shared/detail-panel"
import { InlineAlert } from "@/components/shared/inline-alert"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { UnsavedChangesGuard } from "@/components/shared/unsaved-changes-guard"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Sheet, SheetContent, SheetFooter } from "@/components/ui/sheet"
import { MEDIA_FIELDS } from "@/config/media-fields"
import { FieldGroupForm } from "@/features/content/field-group-form"
import { useActionToast } from "@/hooks/use-action-toast"
import { loadMedia, loadMediaPage, removeMedia, saveMedia } from "@/lib/actions/media"
import type { Media, MediaPatch } from "@/lib/api/types"
import { asString, cloneValues, isSameValues } from "@/lib/forms"
import { ACCEPTED_MEDIA_TYPES, isImageMedia, isPdfMedia } from "@/lib/media-types"
import { parseSaveKey, saveKey } from "@/lib/save-queue"
import { formatDate } from "@/lib/time"
import type { FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

function toValues(record: Media): FormValues {
  return {
    original_filename: record.original_filename,
    visibility: record.visibility,
    alt_text: record.alt_text ?? "",
    width: record.width ?? null,
    height: record.height ?? null,
  }
}

function formatSize(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`
  return `${Math.round(bytes / 1000)} kB`
}

function isImage(record: Media): boolean {
  return record.mime_type.startsWith("image/")
}

/** A lazy thumbnail served through the admin's signed media route. */
function MediaThumbnail({ record, className }: { record: Media; className?: string }) {
  const [failed, setFailed] = useState(false)
  const image = isImage(record)

  return (
    <span
      className={cn(
        "relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-linear-to-br from-muted via-muted/50 to-primary/10",
        className,
      )}
    >
      {image && !failed ? (
        <NextImage
          src={`/api/admin/media/${record.id}/file`}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <NextImage
          src={image ? imagePlaceholder : filePlaceholder}
          alt=""
          width={112}
          height={112}
          className="size-28 object-contain"
        />
      )}
    </span>
  )
}

const VISIBILITY_FILTERS = [
  { value: "all", label: "All" },
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
] as const

const TYPE_FILTERS = [
  { value: "all", label: "All" },
  { value: "images", label: "Images" },
  { value: "documents", label: "Documents" },
] as const

export function MediaScreen({
  initialRecords,
  initialCursor,
}: {
  initialRecords: Media[]
  initialCursor: string | null
}) {
  const queue = useSaveQueue()
  const [initial] = useState(() => {
    const base = Object.fromEntries(initialRecords.map((record) => [record.id, toValues(record)]))
    const values = Object.fromEntries(initialRecords.map((record) => [record.id, toValues(record)]))
    const saved = Object.fromEntries(initialRecords.map((record) => [record.id, toValues(record)]))
    const confirmed = Object.fromEntries(
      initialRecords.map((record) => [record.id, toValues(record)]),
    )
    let records = initialRecords
    const entries = queue
      .getSnapshot()
      .entries.filter((entry) => parseSaveKey(entry.key).collection === "media")

    for (const entry of entries) {
      const { id } = parseSaveKey(entry.key)
      if (!base[id]) continue

      const payload = cloneValues(entry.payload)
      values[id] = payload
      saved[id] = entry.status === "failed" ? cloneValues(base[id]) : cloneValues(payload)

      if (entry.status === "succeeded" && entry.result) {
        const result = entry.result
        if ("draft_version_id" in result) continue
        confirmed[id] = payload
        records = records.map((record) => (record.id === id ? result : record))
      }
    }

    return { values, saved, confirmed, records }
  })
  const [records, setRecords] = useState(initial.records)
  const [cursor, setCursor] = useState<string | null>(initialCursor)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, FormValues>>(initial.values)
  const [saved, setSaved] = useState<Record<string, FormValues>>(initial.saved)
  const [activeId, setActiveId] = useState(initialRecords[0]?.id ?? "")
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [visibility, setVisibility] = useState<"all" | "public" | "private">("all")
  const [type, setType] = useState<"all" | "images" | "documents">("all")
  const [pending, setPending] = useState(false)
  const confirmed = useRef<Record<string, FormValues>>(initial.confirmed)
  const { track, trackResult } = useActionToast()
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [uploadAlt, setUploadAlt] = useState("")
  const [dragging, setDragging] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchTimer = useRef<number | null>(null)

  // Clear a pending search debounce on unmount so it cannot fire late.
  useEffect(
    () => () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current)
    },
    [],
  )

  const requestId = useRef(0)
  const { role } = useSession()
  const invalidatePickers = useInvalidatePickerRecords()
  const isAdmin = role === "admin"

  const active = records.find((record) => record.id === activeId) ?? records[0]
  const activeValues = active ? values[active.id] : {}
  const dirty = Boolean(active) && !isSameValues(activeValues, saved[active?.id ?? ""])
  const anyDirty = records.some((record) => !isSameValues(values[record.id], saved[record.id]))
  const dirtyRef = useRef(dirty)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  // Re-read the row when the inspector opens so the uploader and technical
  // metadata are current; never clobber unsaved edits.
  useEffect(() => {
    if (!inspectorOpen || !activeId) return

    let alive = true

    void loadMedia({ id: activeId }).then((result) => {
      if (!alive || !result.ok) return

      const fresh = result.data
      setRecords((current) => current.map((record) => (record.id === fresh.id ? fresh : record)))

      if (!dirtyRef.current) {
        confirmed.current[fresh.id] = toValues(fresh)
        setValues((current) => ({ ...current, [fresh.id]: toValues(fresh) }))
        setSaved((current) => ({ ...current, [fresh.id]: toValues(fresh) }))
      }
    })

    return () => {
      alive = false
    }
  }, [activeId, inspectorOpen])
  const isPublic = (id: string) => asString(values[id]?.visibility) === "public"
  // Counts stay stable while a filter is applied by unioning the first page
  // with what is loaded now.
  const seenCount = new Set<string>()
  const countRecords = [...initialRecords, ...records].filter((record) => {
    if (seenCount.has(record.id)) return false

    seenCount.add(record.id)

    return true
  })
  const visibilityCounts = {
    all: countRecords.length,
    public: countRecords.filter((record) => isPublic(record.id)).length,
    private: countRecords.filter((record) => !isPublic(record.id)).length,
  }
  const typeCounts = {
    all: countRecords.length,
    images: countRecords.filter((record) => isImage(record)).length,
    documents: countRecords.filter((record) => !isImage(record)).length,
  }
  // The contract filters on search and visibility only; the type filter stays
  // client-side over the loaded pages.
  const visible = records.filter((record) => {
    if (type === "images") return isImage(record)
    if (type === "documents") return !isImage(record)
    return true
  })
  const hasFilters = query.trim() !== "" || visibility !== "all" || type !== "all"

  function mergeValues(items: Media[]) {
    const defaults = Object.fromEntries(items.map((record) => [record.id, toValues(record)]))

    confirmed.current = { ...defaults, ...confirmed.current }
    setValues((current) => ({ ...defaults, ...current }))
    setSaved((current) => ({ ...defaults, ...current }))
  }

  /** Replace the grid with the first page for the current filters. */
  async function reload(next: { q: string; visibility: "all" | "public" | "private" }) {
    const id = ++requestId.current
    setRefreshing(true)
    setLoadError(null)

    const result = await loadMediaPage({
      q: next.q.trim() || undefined,
      visibility: next.visibility === "all" ? undefined : next.visibility,
      cursor: null,
    })

    if (id !== requestId.current) return

    setRefreshing(false)

    if (!result.ok) {
      setLoadError(result.message)
      return
    }

    const items = result.data.items
    setRecords(items)
    setCursor(result.data.nextCursor)
    mergeValues(items)
    setActiveId((current) =>
      items.some((item) => item.id === current) ? current : (items[0]?.id ?? ""),
    )
    setSelectedIds((current) =>
      current.filter((selected) => items.some((item) => item.id === selected)),
    )
  }

  function changeQuery(value: string) {
    setQuery(value)

    if (searchTimer.current) window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => {
      void reload({ q: value, visibility })
    }, 250)
  }

  function changeVisibility(value: "all" | "public" | "private") {
    if (searchTimer.current) window.clearTimeout(searchTimer.current)
    setVisibility(value)
    void reload({ q: query, visibility: value })
  }

  function changeType(value: "all" | "images" | "documents") {
    setType(value)
  }

  async function loadMore() {
    if (!cursor || loadingMore || refreshing) return

    const id = requestId.current
    setLoadingMore(true)
    setLoadError(null)

    const result = await loadMediaPage({
      q: query.trim() || undefined,
      visibility: visibility === "all" ? undefined : visibility,
      cursor,
    })

    setLoadingMore(false)

    if (id !== requestId.current) return

    if (!result.ok) {
      setLoadError(result.message)
      return
    }

    const items = result.data.items
    setRecords((current) => {
      const seen = new Set(current.map((record) => record.id))
      return [...current, ...items.filter((record) => !seen.has(record.id))]
    })
    mergeValues(items)
    setCursor(result.data.nextCursor)
  }

  function open(record: Media) {
    setActiveId(record.id)
    setInspectorOpen(true)
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  async function removeSelected() {
    if (selectedIds.length === 0 || pending) return

    const ids = selectedIds
    const settled = await Promise.all(ids.map((id) => queue.settle(saveKey("media", id))))
    if (settled.some((ok) => !ok)) return

    setPending(true)
    const results = await track(Promise.all(ids.map((id) => removeMedia({ id, path: "/media" }))), {
      pending: `Deleting ${ids.length} media file${ids.length === 1 ? "" : "s"}…`,
      success: (entries) => {
        const removed = entries.filter((entry) => entry.ok).length
        return removed === entries.length
          ? `${removed} media file${removed === 1 ? "" : "s"} deleted`
          : `${removed} of ${entries.length} media files deleted`
      },
    })
    const removed = new Set(ids.filter((_, index) => results[index]?.ok))

    setPending(false)
    setConfirmBulkDelete(false)
    if (removed.size > 0) invalidatePickers()
    for (const id of removed) {
      delete confirmed.current[id]
      queue.forget(saveKey("media", id))
    }
    setRecords((current) => current.filter((record) => !removed.has(record.id)))
    setSelectedIds([])
  }

  function patchFor(recordValues: FormValues): MediaPatch {
    return {
      original_filename: asString(recordValues.original_filename),
      alt_text: asString(recordValues.alt_text).trim() || null,
      visibility: asString(recordValues.visibility) === "private" ? "private" : "public",
      width:
        typeof recordValues.width === "number" && recordValues.width > 0
          ? recordValues.width
          : null,
      height:
        typeof recordValues.height === "number" && recordValues.height > 0
          ? recordValues.height
          : null,
    }
  }

  function enqueueMedia(record: Media, recordValues: FormValues): Promise<boolean> {
    const id = record.id
    const snapshot = cloneValues(recordValues)

    setSaved((current) => ({ ...current, [id]: cloneValues(snapshot) }))

    return queue.enqueue({
      key: saveKey("media", id),
      subject: `“${asString(snapshot.original_filename) || record.original_filename}”`,
      payload: snapshot,
      expectedVersionId: null,
      run: () =>
        saveMedia({
          id,
          patch: patchFor(snapshot),
          path: "/media",
        }),
    })
  }

  function save(): Promise<boolean> {
    if (!active || pending) return Promise.resolve(false)
    return enqueueMedia(active, activeValues)
  }

  /**
   * Persist every dirty row, for the unsaved-changes guard: its Save must not
   * write only the open row and lose the others' edits.
   */
  function saveAll(): Promise<boolean> {
    if (pending) return Promise.resolve(false)

    const jobs = records
      .filter((record) => !isSameValues(values[record.id], saved[record.id]))
      .map((record) => enqueueMedia(record, values[record.id]))

    if (jobs.length === 0) return Promise.resolve(true)
    return Promise.all(jobs).then((results) => results.every(Boolean))
  }

  useSaveEvents((event) => {
    const { collection, id } = parseSaveKey(event.key)
    if (collection !== "media") return

    if (event.type === "failure") {
      setSaved((current) => ({
        ...current,
        [id]: cloneValues(confirmed.current[id] ?? {}),
      }))
      return
    }

    const result = event.result
    if ("draft_version_id" in result) return

    confirmed.current[id] = cloneValues(event.payload)
    if (event.final) {
      setSaved((current) => ({ ...current, [id]: cloneValues(event.payload) }))
    }
    invalidatePickers()
    setRecords((current) => current.map((record) => (record.id === id ? result : record)))
  })

  function discard() {
    if (!active) return
    setValues((current) => ({ ...current, [active.id]: cloneValues(saved[active.id]) }))
  }

  async function remove() {
    if (!active || pending) return
    const key = saveKey("media", active.id)
    if (!(await queue.settle(key))) return

    setPending(true)

    const result = await trackResult(removeMedia({ id: active.id, path: "/media" }), {
      pending: `Deleting “${active.original_filename}”…`,
      success: `“${active.original_filename}” deleted`,
    })
    const removedId = active.id

    setPending(false)
    setConfirmDelete(false)

    if (!result.ok) return

    invalidatePickers()
    delete confirmed.current[removedId]
    queue.forget(saveKey("media", removedId))
    const remaining = records.filter((record) => record.id !== removedId)
    setRecords(remaining)

    if (active?.id === removedId) {
      setActiveId(remaining[0]?.id ?? "")
      setInspectorOpen(false)
    }
  }

  async function upload(file: File, altText: string) {
    setPending(true)

    const fileVisibility = isPdfMedia(file) ? "private" : "public"
    const form = new FormData()
    form.set("file", file)
    form.set("visibility", fileVisibility)
    if (altText.trim()) form.set("alt_text", altText.trim())

    try {
      const media = await track(
        (async () => {
          const response = await fetch("/api/admin/media/upload", {
            method: "POST",
            body: form,
          })
          const body = (await response.json().catch(() => null)) as
            Media | { error?: { message?: string } } | null

          if (!response.ok) {
            throw new Error(
              (body as { error?: { message?: string } } | null)?.error?.message ??
                "That file could not be uploaded.",
            )
          }

          return body as Media
        })(),
        { pending: `Uploading “${file.name}”…`, success: `“${file.name}” uploaded` },
      )
      setQuery("")
      setVisibility("all")
      setType("all")
      if (searchTimer.current) window.clearTimeout(searchTimer.current)
      setPendingFile(null)
      setUploadAlt("")
      await reload({ q: "", visibility: "all" })
      invalidatePickers()
      setActiveId(media.id)
      setInspectorOpen(true)
    } catch {
      // The tracked operation already toasted the failure.
    } finally {
      setPending(false)
    }
  }

  function selectFile(file: File) {
    setLoadError(null)

    if (!isImageMedia(file) && !isPdfMedia(file)) {
      setLoadError("Only JPEG, PNG, WebP, AVIF images and PDFs can be uploaded.")
      return
    }

    setPendingFile(file)
    setUploadAlt("")
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setDragging(false)
    if (pending) return

    const file = event.dataTransfer.files?.[0]
    if (!file) return

    selectFile(file)
  }

  const uploadCard = (
    <button
      type="button"
      disabled={pending}
      aria-label="Upload a file"
      onClick={() => inputRef.current?.click()}
      onDragEnter={(event) => {
        event.preventDefault()
        if (!pending) setDragging(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        if (!pending) setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={handleDrop}
      className={cn(
        "group/upload relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-card text-left shadow-card transition-[box-shadow,opacity] duration-200 outline-none hover:shadow-raised focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
        dragging ? "ring-2 ring-primary/60" : "ring-1 ring-border/60",
      )}
    >
      <span
        className={cn(
          "relative flex aspect-[16/10] flex-col items-center justify-center gap-2.5 overflow-hidden border-b border-dashed transition-colors",
          dragging
            ? "border-primary/40 bg-primary/[0.06]"
            : "border-border/70 bg-linear-to-br from-primary/[0.05] via-muted/10 to-transparent",
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 size-32 rounded-full bg-primary/10 blur-2xl"
        />
        <span
          className={cn(
            "relative flex size-12 items-center justify-center rounded-2xl bg-card shadow-sm ring-1 transition-colors",
            dragging
              ? "text-primary ring-primary/40"
              : "text-muted-foreground ring-border/60 group-hover/upload:text-primary group-hover/upload:ring-primary/30",
          )}
        >
          <Upload aria-hidden="true" className="size-5" />
        </span>
        <span className="relative text-sm font-medium text-muted-foreground">
          {dragging ? "Release to upload" : "Drop a file here"}
        </span>
      </span>
      <span className="flex flex-col gap-1.5 p-4">
        <span className="text-[15px] font-medium">Upload a file</span>
        <span className="text-sm text-pretty text-muted-foreground">
          Click to browse, or drag and drop.
        </span>
        <span className="line-clamp-1 text-sm text-muted-foreground">
          JPEG, PNG, WebP, AVIF or PDF
        </span>
      </span>
    </button>
  )

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Media library"
        description="Every image and document the site can use, and who uploaded it."
        actions={
          <>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              accept={ACCEPTED_MEDIA_TYPES.join(",")}
              aria-label="Upload media"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) selectFile(file)
                event.target.value = ""
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => inputRef.current?.click()}
            >
              <Upload aria-hidden="true" className="size-4" />
              Upload
            </Button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <SearchInput
          value={query}
          label="Search media"
          className="max-w-xs min-w-0"
          onChange={changeQuery}
        />
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-sm text-muted-foreground">
            Visibility
          </span>
          <Select
            items={VISIBILITY_FILTERS}
            value={visibility}
            onValueChange={(next) => {
              if (next) changeVisibility(next)
            }}
          >
            <SelectTrigger aria-label="Filter by visibility" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VISIBILITY_FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}{" "}
                  <span className="text-muted-foreground tabular-nums">
                    ({visibilityCounts[option.value]})
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-sm text-muted-foreground">
            Type
          </span>
          <Select
            items={TYPE_FILTERS}
            value={type}
            onValueChange={(next) => {
              if (next) changeType(next)
            }}
          >
            <SelectTrigger aria-label="Filter by type" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}{" "}
                  <span className="text-muted-foreground tabular-nums">
                    ({typeCounts[option.value]})
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loadError ? <InlineAlert className="mt-4">{loadError}</InlineAlert> : null}

      {selectedIds.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-3 shadow-card">
          <p className="text-sm font-medium tabular-nums">{selectedIds.length} selected</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
              <X aria-hidden="true" className="size-4" />
              Clear
            </Button>
            {isAdmin ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={() => setConfirmBulkDelete(true)}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Delete {selectedIds.length}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {visible.length === 0 && hasFilters ? (
        <div className="mt-8 rounded-2xl border border-dashed px-6 py-10 text-center">
          <p className="text-sm text-pretty text-muted-foreground">
            No files match that search and filter.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              if (searchTimer.current) window.clearTimeout(searchTimer.current)
              setQuery("")
              setVisibility("all")
              setType("all")
              void reload({ q: "", visibility: "all" })
            }}
          >
            <X aria-hidden="true" className="size-4" />
            Clear search and filter
          </Button>
        </div>
      ) : (
        <>
          <div
            aria-busy={refreshing}
            className={cn("mt-6 transition-opacity", refreshing && "opacity-60")}
          >
            <AnimatedList
              items={visible}
              getKey={(record) => record.id}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
              leading={uploadCard}
            >
              {(record) => {
                const entry = values[record.id]
                const publicFile = asString(entry?.visibility) === "public"
                const needsAlt = publicFile && asString(entry?.alt_text).trim().length === 0
                const unsaved = !isSameValues(entry, saved[record.id])
                const selected = selectedIds.includes(record.id)

                return (
                  <div key={record.id} className="group/card relative">
                    {isAdmin ? (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={selected}
                        aria-label={`Select ${asString(entry?.original_filename) || "file"}`}
                        onClick={() => toggleSelected(record.id)}
                        className={cn(
                          "absolute top-3 left-3 z-20 grid size-7 cursor-pointer place-items-center rounded-full shadow-sm ring-1 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                          selected
                            ? "bg-primary text-primary-foreground opacity-100 ring-primary"
                            : "bg-card/90 text-transparent opacity-100 ring-border/60 hover:text-muted-foreground hover:ring-primary/40 lg:opacity-0 lg:group-hover/card:opacity-100 lg:focus-visible:opacity-100",
                        )}
                      >
                        <Check aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => open(record)}
                      className={cn(
                        "group relative flex w-full flex-col overflow-hidden rounded-2xl bg-card text-left shadow-card transition-shadow duration-200 outline-none hover:shadow-raised focus-visible:ring-[3px] focus-visible:ring-ring/40",
                        selected && "ring-2 ring-primary/40",
                      )}
                    >
                      <MediaThumbnail record={record} />
                      <span className="flex flex-col gap-1.5 p-4">
                        <span className="truncate text-[15px] font-medium">
                          {asString(entry?.original_filename) || "Untitled file"}
                        </span>
                        <span className="flex min-w-0 items-center gap-x-2 overflow-hidden text-sm whitespace-nowrap text-muted-foreground">
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-sm",
                              publicFile
                                ? "bg-success/10 text-success"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {publicFile ? "Public" : "Private"}
                          </span>
                          <span className="shrink-0">{formatSize(record.byte_size)}</span>
                          {record.width && record.height ? (
                            <span className="truncate">
                              {record.width} × {record.height}
                            </span>
                          ) : null}
                        </span>
                        <span
                          className={cn(
                            "line-clamp-1 text-sm text-pretty",
                            needsAlt ? "text-warning" : "text-muted-foreground",
                          )}
                        >
                          {needsAlt
                            ? "Alt text needed before this image can be used."
                            : asString(entry?.alt_text) || "No alt text."}
                        </span>
                      </span>
                      {unsaved ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="absolute top-3 right-12 size-2 rounded-full bg-warning ring-2 ring-card"
                          />
                          <span className="sr-only">Unsaved changes</span>
                        </>
                      ) : null}
                    </button>
                    {isAdmin ? (
                      <button
                        type="button"
                        aria-label={`Delete ${asString(entry?.original_filename) || "file"}`}
                        title="Delete"
                        disabled={pending}
                        onClick={(event) => {
                          event.stopPropagation()
                          setActiveId(record.id)
                          setConfirmDelete(true)
                        }}
                        className="absolute top-3 right-3 z-20 grid size-7 place-items-center rounded-full bg-card/90 text-muted-foreground opacity-100 shadow-sm ring-1 ring-border/60 transition-opacity outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50 lg:opacity-0 lg:group-hover/card:opacity-100 lg:focus-visible:opacity-100"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </div>
                )
              }}
            </AnimatedList>
          </div>

          {cursor ? (
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={loadingMore || refreshing}
                onClick={loadMore}
              >
                {loadingMore ? "Loading…" : "Load more files"}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={`Delete ${selectedIds.length} media ${selectedIds.length === 1 ? "file" : "files"}?`}
        description="They leave the library and can no longer be used. Files still referenced by content cannot be deleted."
        confirmLabel={`Delete ${selectedIds.length} media ${selectedIds.length === 1 ? "file" : "files"}`}
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={removeSelected}
      />

      <Sheet
        open={inspectorOpen && Boolean(active)}
        onOpenChange={(next) => {
          if (!pending) setInspectorOpen(next)
        }}
      >
        <SheetContent className="overflow-hidden data-[side=right]:sm:max-w-[480px]">
          {active ? (
            <>
              <DetailHeader
                media={<MediaThumbnail record={active} className="size-14 rounded-xl" />}
                title={asString(activeValues.original_filename) || "Untitled file"}
                subtitle={`${active.uploader?.name ?? "System"} · ${formatDate(active.created_at)}`}
                chips={
                  <>
                    <Chip tone={active.visibility === "public" ? "info" : "neutral"} dot>
                      {active.visibility === "public" ? "Public" : "Private"}
                    </Chip>
                    <Chip>{isImage(active) ? "Image" : "Document"}</Chip>
                  </>
                }
              />

              <div className="min-h-0 flex-1 overflow-y-auto">
                <DetailSection title="Overview">
                  <DetailRows>
                    <DetailRow label="Type">{active.mime_type}</DetailRow>
                    <DetailRow label="Size">{formatSize(active.byte_size)}</DetailRow>
                    <DetailRow label="Dimensions">
                      {active.width && active.height ? `${active.width} × ${active.height}` : "—"}
                    </DetailRow>
                    <DetailRow label="Uploaded">{formatDate(active.created_at)}</DetailRow>
                  </DetailRows>
                </DetailSection>

                <DetailSection>
                  <FieldGroupForm
                    groups={MEDIA_FIELDS}
                    values={activeValues}
                    baselineValues={saved[active.id]}
                    embedded
                    idPrefix={`media-${active.id}`}
                    onChange={(next) => setValues((current) => ({ ...current, [active.id]: next }))}
                  />
                </DetailSection>
              </div>
            </>
          ) : null}

          <SheetFooter>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  nativeButton={false}
                  disabled={!active || dirty}
                  title={dirty ? "Save or discard your changes first" : undefined}
                  render={
                    <a
                      href={active ? `/api/admin/media/${active.id}/file` : undefined}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <ExternalLink aria-hidden="true" className="size-4" />
                  Open file
                </Button>
                {isAdmin ? (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={!active || dirty || pending}
                    title={dirty ? "Save or discard your changes first" : undefined}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    Delete
                  </Button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <EditorActionBar
                  dirty={dirty}
                  pending={pending}
                  saving={false}
                  onDiscard={discard}
                  onSave={save}
                />
              </div>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this media file?"
        description="It leaves the library and can no longer be used. Files still referenced by content cannot be deleted."
        confirmLabel="Delete media file"
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={remove}
      />

      <Dialog
        open={pendingFile !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setPendingFile(null)
            setUploadAlt("")
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload file</DialogTitle>
            <DialogDescription className="truncate">{pendingFile?.name}</DialogDescription>
          </DialogHeader>
          {pendingFile && isImageMedia(pendingFile) ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="upload-alt-text">Alt text</Label>
              <Input
                id="upload-alt-text"
                value={uploadAlt}
                maxLength={1000}
                onChange={(event) => setUploadAlt(event.target.value)}
              />
              <p className="text-sm text-pretty text-muted-foreground">
                Describe the image for people who cannot see it. Public images need this before they
                can be used.
              </p>
            </div>
          ) : (
            <p className="text-sm text-pretty text-muted-foreground">
              PDFs are stored privately and are not shown on the public site.
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setPendingFile(null)
                setUploadAlt("")
              }}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                pending ||
                !pendingFile ||
                (isImageMedia(pendingFile) && uploadAlt.trim().length === 0)
              }
              onClick={() => {
                if (pendingFile) void upload(pendingFile, uploadAlt)
              }}
            >
              <Upload aria-hidden="true" className="size-4" />
              {pending ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UnsavedChangesGuard
        dirty={anyDirty}
        onSave={() => {
          void saveAll()
          return Promise.resolve(true)
        }}
      />
    </div>
  )
}
