"use client"

import { Eye, EyeOff, FolderKanban, Globe2, Pencil, Plus, SearchX, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { Chip } from "@/components/shared/chip"
import { useSession } from "@/components/providers/session-provider"
import { useInvalidatePickerRecords } from "@/components/providers/picker-records-provider"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterPill } from "@/components/shared/filter-pill"
import { PageHeader } from "@/components/shared/page-header"
import { RecordCard } from "@/components/shared/record-card"
import { SearchInput } from "@/components/shared/search-input"
import { Button, buttonVariants } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useActionToast } from "@/hooks/use-action-toast"
import {
  createContentRecord,
  publishContentRecord,
  unpublishContentRecord,
} from "@/lib/actions/content"
import type { LoadedCollection } from "@/lib/api/content"
import { CONTENT_STATE_TONES, contentState, contentStateLabel } from "@/lib/content-state"
import type { ContentRecord } from "@/lib/content-state"
import { asString, asStringArray } from "@/lib/forms"
import { toneSoft } from "@/lib/tone"
import { cn } from "@/lib/utils"
import { categoryLabel, categoryOptions } from "./category-options"

function StateChip({ record }: { record: ContentRecord }) {
  const state = contentState(record)

  return (
    <Chip tone={CONTENT_STATE_TONES[state]} dot>
      {contentStateLabel(state)}
    </Chip>
  )
}

export function ProjectsScreen({
  categories,
  projects,
}: {
  categories: LoadedCollection
  projects: LoadedCollection
}) {
  const [records, setRecords] = useState<ContentRecord[]>(projects.records)
  const [values, setValues] = useState(projects.values)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [pending, setPending] = useState(false)
  const { trackResult, notify } = useActionToast()
  const invalidatePickers = useInvalidatePickerRecords()
  const [confirmUnpublish, setConfirmUnpublish] = useState<ContentRecord | null>(null)
  const [selected, setSelected] = useState<ContentRecord | null>(null)
  const reduceMotion = useReducedMotion()
  const { role } = useSession()
  const router = useRouter()
  const isAdmin = role === "admin"
  const options = categoryOptions(categories)

  const search = query.trim().toLowerCase()
  const visible = records.filter((record) => {
    const entry = values[record.id]
    const haystack = `${asString(entry?.title)} ${asString(entry?.client_need)}`.toLowerCase()
    const matchesQuery = search.length === 0 || haystack.includes(search)
    const matchesCategory = category === "all" || asString(entry?.service_category_id) === category

    return matchesQuery && matchesCategory
  })
  const categoryCounts: Record<string, number> = {
    all: records.length,
    ...Object.fromEntries(
      options.map((option) => [
        option.value,
        records.filter(
          (record) => asString(values[record.id]?.service_category_id) === option.value,
        ).length,
      ]),
    ),
  }

  async function add() {
    if (pending) return

    setPending(true)

    const id = crypto.randomUUID()
    const result = await trackResult(
      createContentRecord({
        collection: "projects",
        data: {
          collection: "projects",
          title: "Untitled project",
          client_need: "Not set",
          work_done: "Not set",
          result: null,
          technologies: [],
          service_category_id: null,
          media: [],
        },
        slug: `untitled-${id.slice(0, 8)}`,
        path: "/projects",
      }),
      { pending: "Creating project…", success: "Project created" },
    )

    setPending(false)

    if (!result.ok) return

    notify("Opening created project")
    invalidatePickers()
    router.push(`/projects/${result.data.record.id}`)
  }

  async function publish(record: ContentRecord) {
    if (pending) return

    setPending(true)

    const result = await trackResult(
      publishContentRecord({
        collection: "projects",
        id: record.id,
        path: "/projects",
      }),
      {
        pending: "Publishing project…",
        success: `Project “${asString(values[record.id]?.title) || "Untitled"}” published`,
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
      unpublishContentRecord({
        collection: "projects",
        id: target.id,
        path: "/projects",
      }),
      {
        pending: "Unpublishing project…",
        success: `Project “${asString(values[target.id]?.title) || "Untitled"}” unpublished`,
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

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Projects"
        description="Case studies the site can show. A project needs an active client approval before it can be published."
        actions={
          <Button
            type="button"
            data-new-record=""
            aria-keyshortcuts="Shift+N"
            disabled={pending}
            onClick={add}
          >
            <Plus aria-hidden="true" className="size-4" />
            {pending ? "Creating…" : "New project"}
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <SearchInput
            value={query}
            label="Search projects"
            className="max-w-xs min-w-0"
            onChange={setQuery}
          />
          <div className="flex flex-wrap gap-1.5">
            <FilterPill
              active={category === "all"}
              layoutId="project-category-pill"
              reduceMotion={reduceMotion}
              count={categoryCounts.all}
              onClick={() => setCategory("all")}
            >
              All
            </FilterPill>
            {options.map((option) => (
              <FilterPill
                key={option.value}
                active={category === option.value}
                layoutId="project-category-pill"
                reduceMotion={reduceMotion}
                count={categoryCounts[option.value]}
                onClick={() => setCategory(option.value)}
              >
                {option.label}
              </FilterPill>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={records.length === 0 ? FolderKanban : SearchX}
          tone={records.length === 0 ? "info" : "neutral"}
          title={records.length === 0 ? "No projects yet" : "Nothing matches that search"}
          description={
            records.length === 0
              ? "Create the first project, then fill in the brief and media."
              : "Try another word, or clear the search and category."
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
                New project
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQuery("")
                  setCategory("all")
                }}
              >
                <X aria-hidden="true" className="size-4" />
                Clear search and filter
              </Button>
            )
          }
        />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((record) => {
            const entry = values[record.id]
            const state = contentState(record)
            const approvalActive = Boolean(record.approval?.active)
            const canPublish = isAdmin && state !== "published"
            const approvalBlocked = state !== "published" && !approvalActive
            const categoryName = categoryLabel(options, asString(entry?.service_category_id))

            return (
              <RecordCard
                key={record.id}
                href={`/projects/${record.id}`}
                title={asString(entry?.title) || "Untitled project"}
                icon={FolderKanban}
                tone={CONTENT_STATE_TONES[state]}
                meta={
                  <>
                    <span className="text-foreground/70">
                      {categoryName || "No service category"}
                    </span>
                    {" · "}
                    {asString(entry?.client_need) || "No client brief yet."}
                  </>
                }
                chips={
                  <>
                    <StateChip record={record} />
                    {state !== "published" ? (
                      approvalActive ? (
                        <Chip tone="success" dot>
                          Approved
                        </Chip>
                      ) : isAdmin ? (
                        <Link
                          href={`/approvals?record=${record.id}`}
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40",
                            toneSoft.warning,
                          )}
                        >
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                          Needs approval
                        </Link>
                      ) : null
                    ) : null}
                  </>
                }
                footer={
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelected(record)}
                    >
                      <Eye aria-hidden="true" className="size-4" />
                      Open
                    </Button>
                    <Link
                      href={`/projects/${record.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </Link>
                    {canPublish ? (
                      <Button
                        type="button"
                        variant="success"
                        size="sm"
                        disabled={pending || approvalBlocked}
                        title={
                          approvalBlocked ? "Record an active client approval first" : undefined
                        }
                        onClick={() => publish(record)}
                      >
                        <Globe2 aria-hidden="true" className="size-4" />
                        Publish
                      </Button>
                    ) : null}
                    {isAdmin && state === "published" ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={pending}
                        onClick={() => setConfirmUnpublish(record)}
                      >
                        <EyeOff aria-hidden="true" className="size-4" />
                        Unpublish
                      </Button>
                    ) : null}
                  </>
                }
              />
            )
          })}
        </div>
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) setSelected(null)
        }}
      >
        <SheetContent className="w-full data-[side=right]:w-full data-[side=right]:sm:max-w-[560px]">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle className="truncate pr-8">
                  {asString(values[selected.id]?.title) || "Untitled project"}
                </SheetTitle>
                <SheetDescription>
                  {categoryLabel(options, asString(values[selected.id]?.service_category_id)) ||
                    "No service category"}
                </SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-4">
                <div className="flex flex-wrap gap-2">
                  <StateChip record={selected} />
                  {contentState(selected) !== "published" ? (
                    selected.approval?.active ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm",
                          toneSoft.success,
                        )}
                      >
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        Client approved
                      </span>
                    ) : isAdmin ? (
                      <Link
                        href={`/approvals?record=${selected.id}`}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm underline-offset-4 hover:underline",
                          toneSoft.warning,
                        )}
                      >
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        Needs client approval
                      </Link>
                    ) : null
                  ) : null}
                </div>

                <dl className="mt-6 grid gap-5 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Client need</dt>
                    <dd className="mt-1 text-[15px] text-pretty">
                      {asString(values[selected.id]?.client_need) || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Work done</dt>
                    <dd className="mt-1 text-[15px] text-pretty">
                      {asString(values[selected.id]?.work_done) || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Result</dt>
                    <dd className="mt-1 text-[15px] text-pretty">
                      {asString(values[selected.id]?.result) || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Technologies</dt>
                    <dd className="mt-1 text-[15px] text-pretty">
                      {asStringArray(values[selected.id]?.technologies).join(", ") || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Updated</dt>
                    <dd className="mt-1 text-[15px]">
                      {selected.updatedBy} · {selected.updatedAt}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="mt-auto flex items-center justify-end gap-2 p-4">
                <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                  <X aria-hidden="true" className="size-4" />
                  Close
                </Button>
                <Link
                  href={`/projects/${selected.id}`}
                  className={buttonVariants({ variant: "default", size: "sm" })}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit project
                </Link>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmUnpublish !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmUnpublish(null)
        }}
        title="Unpublish this project?"
        description="It leaves the public site until you publish it again. A draft copy is kept."
        confirmLabel="Unpublish"
        pendingLabel="Unpublishing…"
        pending={pending}
        confirmIcon={EyeOff}
        onConfirm={unpublish}
      />
    </div>
  )
}
