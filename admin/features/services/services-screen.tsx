"use client"

import { EyeOff, Globe2, Layers, Pencil, Plus, SearchX, Tag, Trash2, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { useInvalidatePickerRecords } from "@/components/providers/picker-records-provider"
import { useSession } from "@/components/providers/session-provider"
import { Chip } from "@/components/shared/chip"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterPill } from "@/components/shared/filter-pill"
import { PageHeader } from "@/components/shared/page-header"
import { RowAction } from "@/components/shared/row-action"
import { SearchInput } from "@/components/shared/search-input"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useActionToast } from "@/hooks/use-action-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  createContentRecord,
  deleteContentRecord,
  publishContentRecord,
  unpublishContentRecord,
} from "@/lib/actions/content"
import type { LoadedCollection } from "@/lib/api/content"
import {
  CONTENT_STATE_TONES,
  contentState,
  contentStateLabel,
  type ContentRecord,
} from "@/lib/content-state"
import { asString } from "@/lib/forms"

import { groupServices, listCategories, UNCATEGORISED } from "./group-services"
import { ManageCategories } from "./manage-categories"

/** Rows shown per page in the services table. */
const PAGE_SIZE = 20

export function ServicesScreen({
  categories,
  services,
}: {
  categories: LoadedCollection
  services: LoadedCollection
}) {
  const [records, setRecords] = useState<ContentRecord[]>(services.records)
  const [values, setValues] = useState(services.values)
  const [categoryData, setCategoryData] = useState<LoadedCollection>(categories)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [page, setPage] = useState(0)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [confirmUnpublish, setConfirmUnpublish] = useState<ContentRecord | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ContentRecord | null>(null)
  const [pending, setPending] = useState(false)
  const { trackResult, notify } = useActionToast()
  const invalidatePickers = useInvalidatePickerRecords()
  const reduceMotion = useReducedMotion()
  const { role } = useSession()
  const router = useRouter()
  const isAdmin = role === "admin"

  const categoryList = listCategories(categoryData)
  const filterIsKnown =
    category === "all" ||
    category === UNCATEGORISED ||
    categoryList.some((entry) => entry.id === category)
  const activeFilter = filterIsKnown ? category : "all"
  const { lanes, counts, total, uncategorised } = groupServices({
    records,
    values,
    categories: categoryList,
    query,
    category: activeFilter,
  })
  const published = records.filter((record) => contentState(record) === "published").length
  // The table is flat; the category filter and search still run through `groupServices`.
  const rows = lanes.flatMap((lane) =>
    lane.records.map((record) => ({ record, category: lane.label })),
  )
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const pageIndex = Math.min(page, pageCount - 1)
  const pageStart = pageIndex * PAGE_SIZE
  const pageRecords = rows.slice(pageStart, pageStart + PAGE_SIZE)

  function changeQuery(next: string) {
    setQuery(next)
    setPage(0)
  }

  function changeCategory(next: string) {
    setCategory(next)
    setPage(0)
  }

  async function add() {
    if (pending) return

    // A service belongs to a category, so there is nothing to create until one
    // exists. Open the category manager instead of sending an empty id (a 422).
    const categoryId = categoryData.records[0]?.id
    if (!categoryId) {
      setCategoriesOpen(true)
      return
    }

    setPending(true)

    const id = crypto.randomUUID()
    const result = await trackResult(
      createContentRecord({
        collection: "services",
        data: {
          collection: "services",
          category_id: categoryId,
          title: "Untitled service",
          short_description: "Not set",
          long_description: null,
          icon_media_id: null,
        },
        slug: `untitled-${id.slice(0, 8)}`,
        path: "/services",
      }),
      { pending: "Creating service…", success: "Service created" },
    )

    setPending(false)

    if (!result.ok) return

    notify("Opening created service")
    invalidatePickers()
    router.push(`/services/${result.data.record.id}`)
  }

  async function publish(record: ContentRecord) {
    if (pending) return

    setPending(true)

    const result = await trackResult(
      publishContentRecord({ collection: "services", id: record.id, path: "/services" }),
      {
        pending: "Publishing service…",
        success: `Service “${asString(values[record.id]?.title) || "Untitled"}” published`,
      },
    )

    setPending(false)

    if (!result.ok) return

    setRecords((current) => current.map((entry) => (entry.id === record.id ? result.data : entry)))
  }

  async function unpublish() {
    if (!confirmUnpublish || pending) return

    const target = confirmUnpublish

    setPending(true)

    const result = await trackResult(
      unpublishContentRecord({ collection: "services", id: target.id, path: "/services" }),
      {
        pending: "Unpublishing service…",
        success: `Service “${asString(values[target.id]?.title) || "Untitled"}” unpublished`,
      },
    )

    setPending(false)
    setConfirmUnpublish(null)

    if (!result.ok) return

    setRecords((current) =>
      current.map((entry) => (entry.id === target.id ? result.data.record : entry)),
    )
    setValues((current) => ({ ...current, [target.id]: result.data.values }))
  }

  async function remove() {
    if (!confirmDelete || pending) return

    const target = confirmDelete

    setPending(true)

    const result = await trackResult(
      deleteContentRecord({ collection: "services", id: target.id, path: "/services" }),
      {
        pending: "Deleting service…",
        success: `Service “${asString(values[target.id]?.title) || "Untitled"}” deleted`,
      },
    )

    setPending(false)
    setConfirmDelete(null)

    if (!result.ok) return

    setRecords((current) => current.filter((entry) => entry.id !== target.id))
    setValues((current) => {
      const next = { ...current }
      delete next[target.id]
      return next
    })
    invalidatePickers()
  }

  const empty = records.length === 0

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Services"
        description="The capabilities the site offers, with the category each one belongs to."
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => setCategoriesOpen(true)}>
              <Tag aria-hidden="true" className="size-4" />
              Categories
            </Button>
            <Button
              type="button"
              data-new-record=""
              aria-keyshortcuts="Shift+N"
              disabled={pending || categoryData.records.length === 0}
              title={
                categoryData.records.length === 0 ? "Create a service category first" : undefined
              }
              onClick={add}
            >
              <Plus aria-hidden="true" className="size-4" />
              {pending ? "Creating…" : "New service"}
            </Button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <SearchInput
            value={query}
            label="Search services"
            className="max-w-xs min-w-0"
            onChange={changeQuery}
          />
          <div className="flex flex-wrap gap-1.5">
            <FilterPill
              active={activeFilter === "all"}
              layoutId="service-category-pill"
              reduceMotion={reduceMotion}
              count={counts.all}
              onClick={() => changeCategory("all")}
            >
              All
            </FilterPill>
            {categoryList.map((entry) => (
              <FilterPill
                key={entry.id}
                active={activeFilter === entry.id}
                layoutId="service-category-pill"
                reduceMotion={reduceMotion}
                count={counts[entry.id] ?? 0}
                onClick={() => changeCategory(entry.id)}
              >
                {entry.label}
              </FilterPill>
            ))}
            {uncategorised > 0 ? (
              <FilterPill
                active={activeFilter === UNCATEGORISED}
                layoutId="service-category-pill"
                reduceMotion={reduceMotion}
                count={counts[UNCATEGORISED] ?? 0}
                onClick={() => changeCategory(UNCATEGORISED)}
              >
                Uncategorised
              </FilterPill>
            ) : null}
          </div>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {total} {total === 1 ? "service" : "services"} · {published} live
        </p>
      </div>

      {lanes.length === 0 ? (
        <EmptyState
          icon={empty ? Layers : SearchX}
          tone={empty ? "info" : "neutral"}
          title={empty ? "No services yet" : "Nothing matches that search"}
          description={
            empty
              ? "Create the first service, then fill in its description and icon."
              : "Try another word, or clear the search and category."
          }
          className="mt-8"
          action={
            empty ? (
              <Button
                type="button"
                data-new-record=""
                aria-keyshortcuts="Shift+N"
                disabled={pending}
                onClick={add}
              >
                <Plus aria-hidden="true" className="size-4" />
                New service
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  changeQuery("")
                  changeCategory("all")
                }}
              >
                <X aria-hidden="true" className="size-4" />
                Clear search and filter
              </Button>
            )
          }
        />
      ) : (
        <>
          <DataTable className="mt-6">
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[250px]">Service</TableHead>
                <TableHead className="w-[170px]">Category</TableHead>
                <TableHead className="w-[150px]">State</TableHead>
                <TableHead className="w-[150px]">Updated by</TableHead>
                <TableHead className="w-[150px]">Updated at</TableHead>
                <TableHead className="w-[220px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRecords.map(({ record, category: categoryName }) => {
                const entry = values[record.id]
                const state = contentState(record)
                const iconId = asString(entry?.icon_media_id)
                const canPublish = isAdmin && state !== "published"
                const canUnpublish = isAdmin && state === "published"
                const canDelete = isAdmin && record.published_version_id === null

                return (
                  <TableRow
                    key={record.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/services/${record.id}`)}
                  >
                    <TableCell>
                      <span className="flex items-center gap-3">
                        <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-muted">
                          {iconId ? (
                            <Image
                              src={`/api/admin/media/${iconId}/file`}
                              alt=""
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <Layers
                              aria-hidden="true"
                              className="absolute inset-0 m-auto size-4 text-muted-foreground"
                            />
                          )}
                        </span>
                        <span className="min-w-0">
                          <Link
                            href={`/services/${record.id}`}
                            onClick={(event) => event.stopPropagation()}
                            className="block truncate text-[15px] font-medium hover:underline"
                          >
                            {asString(entry?.title) || "Untitled service"}
                          </Link>
                          <span className="block max-w-[48ch] truncate text-sm text-muted-foreground">
                            {asString(entry?.short_description) || "No short description yet."}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{categoryName}</TableCell>
                    <TableCell>
                      <Chip tone={CONTENT_STATE_TONES[state]} dot>
                        {contentStateLabel(state)}
                      </Chip>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{record.updatedBy}</TableCell>
                    <TableCell className="text-muted-foreground">{record.updatedAt}</TableCell>
                    <TableCell>
                      <span className="flex items-center justify-end gap-0.5">
                        <RowAction
                          label="Edit"
                          tone="neutral"
                          onSelect={() => router.push(`/services/${record.id}`)}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </RowAction>
                        {canPublish ? (
                          <RowAction
                            label="Publish"
                            tone="success"
                            disabled={pending}
                            onSelect={() => publish(record)}
                          >
                            <Globe2 aria-hidden="true" className="size-4" />
                          </RowAction>
                        ) : null}
                        {canUnpublish ? (
                          <RowAction
                            label="Unpublish"
                            tone="danger"
                            disabled={pending}
                            onSelect={() => setConfirmUnpublish(record)}
                          >
                            <EyeOff aria-hidden="true" className="size-4" />
                          </RowAction>
                        ) : null}
                        {canDelete ? (
                          <RowAction
                            label="Delete"
                            tone="danger"
                            disabled={pending}
                            onSelect={() => setConfirmDelete(record)}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </RowAction>
                        ) : null}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </DataTable>

          {pageCount > 1 ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <p className="text-sm text-muted-foreground tabular-nums">
                Showing {pageStart + 1}–{pageStart + pageRecords.length} of {rows.length}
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
        </>
      )}

      <ManageCategories
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        categories={categoryData}
        onChange={setCategoryData}
        serviceCounts={counts}
      />

      <ConfirmDialog
        open={confirmUnpublish !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmUnpublish(null)
        }}
        title="Unpublish this service?"
        description="It leaves the public site until you publish it again. A draft copy is kept."
        confirmLabel="Unpublish service"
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
        title="Delete this service?"
        description="It is removed from the admin and cannot be recovered. Publish state and version history go with it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={pending}
        confirmIcon={Trash2}
        onConfirm={remove}
      />
    </div>
  )
}
