"use client"

import { EyeOff, Globe2, MoreHorizontal, Pencil, Plus, Tag, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react"

import { useSaveEvents, useSaveQueue } from "@/components/providers/save-queue-provider"
import { Chip } from "@/components/shared/chip"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { EmptyState } from "@/components/shared/empty-state"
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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { CATEGORY_FIELDS } from "@/config/service-fields"
import { FieldRenderer } from "@/features/content/field-renderer"
import { useActionToast } from "@/hooks/use-action-toast"
import {
  createContentRecord,
  deleteContentRecord,
  publishContentRecord,
  saveContentDraft,
  unpublishContentRecord,
} from "@/lib/actions/content"
import type { LoadedCollection } from "@/lib/api/content"
import {
  CONTENT_STATE_TONES,
  contentState,
  contentStateLabel,
  type ContentRecord,
} from "@/lib/content-state"
import { asString, cloneValues, getFieldValue, setFieldValue } from "@/lib/forms"
import { parseSaveKey, saveKey } from "@/lib/save-queue"
import type { FormValues } from "@/lib/types/forms"

const CATEGORY_FORM_FIELDS = CATEGORY_FIELDS[0]?.fields ?? []

type Draft = { record: ContentRecord | null; values: FormValues }

/** The categories sheet: create, rename, publish and delete service categories. */
export function ManageCategories({
  open,
  onOpenChange,
  categories,
  onChange,
  serviceCounts,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: LoadedCollection
  onChange: Dispatch<SetStateAction<LoadedCollection>>
  serviceCounts: Record<string, number>
}) {
  const [editing, setEditing] = useState<Draft | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ContentRecord | null>(null)
  const [pending, setPending] = useState(false)
  const queue = useSaveQueue()
  const confirmed = useRef<Record<string, FormValues>>(cloneValues(categories.values))
  const hydrated = useRef(false)
  const { trackResult } = useActionToast()

  function nameOf(id: string): string {
    return asString(categories.values[id]?.name) || "Untitled category"
  }

  function descriptionOf(id: string): string {
    return asString(categories.values[id]?.description)
  }

  function openCreate() {
    setEditing({
      record: null,
      values: { collection: "service-categories", name: "", description: null },
    })
  }

  function openEdit(record: ContentRecord) {
    const entry = queue
      .getSnapshot()
      .entries.find(
        (item) =>
          item.key === saveKey("service-categories", record.id) && item.status !== "succeeded",
      )
    setEditing({
      record,
      values: cloneValues(entry ? entry.payload : (categories.values[record.id] ?? {})),
    })
  }

  async function save() {
    if (!editing || pending) return

    const draft = editing
    const name = asString(draft.values.name).trim()

    if (name === "") return

    if (draft.record) {
      const record = draft.record
      const id = record.id
      const snapshot = cloneValues(draft.values)

      setEditing(null)
      onChange((current) => ({
        ...current,
        values: { ...current.values, [id]: snapshot },
      }))
      void queue.enqueue({
        key: saveKey("service-categories", id),
        subject: `category “${name}”`,
        payload: snapshot,
        expectedVersionId: record.draft_version_id,
        run: (expectedVersionId) =>
          saveContentDraft({
            collection: "service-categories",
            id,
            data: snapshot,
            expectedVersionId,
            path: "/services",
            record,
          }),
      })
      return
    }

    setPending(true)
    const id = crypto.randomUUID()
    const result = await trackResult(
      createContentRecord({
        collection: "service-categories",
        data: draft.values,
        slug: `untitled-${id.slice(0, 8)}`,
        path: "/services",
      }),
      { pending: "Creating category…", success: "Category created" },
    )

    setPending(false)

    if (!result.ok) return

    confirmed.current[result.data.record.id] = cloneValues(result.data.values)
    onChange((current) => ({
      records: [...current.records, result.data.record],
      values: { ...current.values, [result.data.record.id]: result.data.values },
    }))
    setEditing(null)
  }

  useSaveEvents((event) => {
    const { collection, id } = parseSaveKey(event.key)
    if (collection !== "service-categories") return

    if (event.type === "failure") {
      onChange((current) => ({
        ...current,
        values: { ...current.values, [id]: cloneValues(confirmed.current[id] ?? {}) },
      }))
      return
    }

    if (!("draft_version_id" in event.result)) return

    const result = event.result
    confirmed.current[id] = cloneValues(event.payload)
    onChange((current) => ({
      ...current,
      records: current.records.map((record) => (record.id === id ? result : record)),
      ...(event.final ? { values: { ...current.values, [id]: cloneValues(event.payload) } } : {}),
    }))
  })

  useEffect(() => {
    if (hydrated.current) return
    hydrated.current = true

    const entries = queue
      .getSnapshot()
      .entries.filter((entry) => parseSaveKey(entry.key).collection === "service-categories")
    if (entries.length === 0) return

    for (const entry of entries) {
      const { id } = parseSaveKey(entry.key)
      if (entry.status === "failed") continue

      const payload = cloneValues(entry.payload)
      onChange((current) => {
        const result =
          entry.status === "succeeded" && entry.result && "draft_version_id" in entry.result
            ? entry.result
            : undefined
        return {
          ...current,
          records: result
            ? current.records.map((record) => (record.id === id ? result : record))
            : current.records,
          values: { ...current.values, [id]: payload },
        }
      })
      if (entry.status === "succeeded") confirmed.current[id] = payload
    }
  }, [onChange, queue])

  async function publish(record: ContentRecord) {
    if (pending) return
    const key = saveKey("service-categories", record.id)
    if (!(await queue.settle(key))) return

    setPending(true)

    const result = await trackResult(
      publishContentRecord({ collection: "service-categories", id: record.id, path: "/services" }),
      {
        pending: "Publishing category…",
        success: `Category “${nameOf(record.id)}” published`,
      },
    )

    setPending(false)

    if (!result.ok) return

    onChange((current) => ({
      ...current,
      records: current.records.map((entry) => (entry.id === record.id ? result.data : entry)),
    }))
  }

  async function unpublish(record: ContentRecord) {
    if (pending) return
    const key = saveKey("service-categories", record.id)
    if (!(await queue.settle(key))) return

    setPending(true)

    const result = await trackResult(
      unpublishContentRecord({
        collection: "service-categories",
        id: record.id,
        path: "/services",
      }),
      {
        pending: "Unpublishing category…",
        success: `Category “${nameOf(record.id)}” unpublished`,
      },
    )

    setPending(false)

    if (!result.ok) return

    onChange((current) => ({
      records: current.records.map((entry) =>
        entry.id === record.id ? result.data.record : entry,
      ),
      values: { ...current.values, [record.id]: result.data.values },
    }))
  }

  async function remove() {
    if (!confirmDelete || pending) return

    const target = confirmDelete
    const key = saveKey("service-categories", target.id)
    if (!(await queue.settle(key))) return

    setPending(true)

    const result = await trackResult(
      deleteContentRecord({ collection: "service-categories", id: target.id, path: "/services" }),
      { pending: "Deleting category…", success: "Category deleted" },
    )

    setPending(false)
    setConfirmDelete(null)

    if (!result.ok) return

    delete confirmed.current[target.id]
    queue.forget(key)
    onChange((current) => ({
      records: current.records.filter((record) => record.id !== target.id),
      values: Object.fromEntries(
        Object.entries(current.values).filter(([entryKey]) => entryKey !== target.id),
      ),
    }))
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!pending) onOpenChange(next)
        }}
      >
        <SheetContent className="w-full data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]">
          <SheetHeader>
            <SheetTitle>Categories</SheetTitle>
            <SheetDescription>
              Group related services under one heading. A service can only be published while its
              category is published.
            </SheetDescription>
          </SheetHeader>

          <div className="flex items-center justify-between gap-3 px-4">
            <p className="text-sm text-muted-foreground tabular-nums">
              {categories.records.length}{" "}
              {categories.records.length === 1 ? "category" : "categories"}
            </p>
            <Button type="button" size="sm" disabled={pending} onClick={openCreate}>
              <Plus aria-hidden="true" className="size-4" />
              New category
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2">
            {categories.records.length === 0 ? (
              <EmptyState
                compact
                icon={Tag}
                title="No categories yet"
                description="Add a category before you create a service."
                className="mx-2"
                action={
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus aria-hidden="true" className="size-4" />
                    New category
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border/50">
                {categories.records.map((record) => {
                  const state = contentState(record)
                  const count = serviceCounts[record.id] ?? 0

                  return (
                    <li
                      key={record.id}
                      className="flex items-start justify-between gap-3 rounded-xl px-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium">{nameOf(record.id)}</p>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {descriptionOf(record.id) || "No description"}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Chip tone={CONTENT_STATE_TONES[state]} dot>
                            {contentStateLabel(state)}
                          </Chip>
                          <span className="text-sm text-muted-foreground tabular-nums">
                            {count} {count === 1 ? "service" : "services"}
                          </span>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Actions for ${nameOf(record.id)}`}
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-background transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                            >
                              <MoreHorizontal aria-hidden="true" className="size-4" />
                            </button>
                          }
                        />
                        <DropdownMenuContent align="end">
                          <DropdownMenuGroup>
                            <DropdownMenuItem onClick={() => openEdit(record)}>
                              <Pencil aria-hidden="true" className="size-4" />
                              Edit
                            </DropdownMenuItem>
                            {state === "published" ? (
                              <DropdownMenuItem onClick={() => unpublish(record)}>
                                <EyeOff aria-hidden="true" className="size-4" />
                                Unpublish
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => publish(record)}>
                                <Globe2 aria-hidden="true" className="size-4" />
                                Publish
                              </DropdownMenuItem>
                            )}
                            {record.published_version_id === null ? (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setConfirmDelete(record)}
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                                Delete
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="mt-auto flex justify-end border-t p-4">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              <X aria-hidden="true" className="size-4" />
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next && !pending) setEditing(null)
        }}
      >
        <DialogContent>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <DialogHeader>
              <DialogTitle>{editing?.record ? "Edit category" : "New category"}</DialogTitle>
              <DialogDescription>
                Categories group related services under one heading.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 grid gap-5">
              {editing
                ? CATEGORY_FORM_FIELDS.map((field) => (
                    <FieldRenderer
                      key={field.name}
                      field={field}
                      value={getFieldValue(editing.values, field.name)}
                      idPrefix={`category-${editing.record?.id ?? "new"}`}
                      onChange={(next) =>
                        setEditing((current) =>
                          current
                            ? {
                                ...current,
                                values: setFieldValue(current.values, field.name, next),
                              }
                            : current,
                        )
                      }
                    />
                  ))
                : null}
            </div>

            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => setEditing(null)}
              >
                <X aria-hidden="true" className="size-4" />
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : editing?.record ? "Save category" : "Create category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmDelete(null)
        }}
        title={confirmDelete ? `Delete “${nameOf(confirmDelete.id)}”?` : "Delete this category?"}
        description="It is removed for good. A category cannot be deleted while a published service uses it."
        confirmLabel="Delete category"
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={remove}
      />
    </>
  )
}
