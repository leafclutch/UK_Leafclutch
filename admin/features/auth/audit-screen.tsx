"use client"

import { ChevronRight, ExternalLink, Fingerprint, Search, X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import Link from "next/link"
import { useMemo, useRef, useState } from "react"
import { EmptyState } from "@/components/shared/empty-state"
import { InlineAlert } from "@/components/shared/inline-alert"
import { PageHeader } from "@/components/shared/page-header"
import { PersonAvatar } from "@/components/shared/person-avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { loadAuditPage } from "@/lib/actions/audit"
import { unwrapResult } from "@/lib/actions/result"
import { queryKeys } from "@/lib/api/query-keys"
import type { AuditEntry } from "@/lib/api/types"
import { formatDateTime } from "@/lib/time"
import { toneSoft, type Tone } from "@/lib/tone"
import { cn } from "@/lib/utils"

const ACTION_LABELS: Record<string, string> = {
  "auth.sign_in": "Signed in",
  "auth.sign_in_failed": "Failed sign-in",
  "auth.sign_out": "Signed out",
  "auth.invite": "Invite sent",
  "auth.invite_accept": "Invite accepted",
  "auth.password_reset": "Password reset requested",
  "auth.mfa_enrolled": "2FA set up",
  "auth.mfa_reset": "2FA reset",
  "user.role_change": "Role changed",
  "user.disable": "Account disabled",
  "user.enable": "Account enabled",
  "content.create": "Record created",
  "content.draft": "Draft saved",
  "content.submit": "Sent for review",
  "content.publish": "Published",
  "content.unpublish": "Unpublished",
  "content.rollback": "Version restored",
  "content.delete": "Record deleted",
  "content.order": "Order changed",
  "approval.record": "Client approval recorded",
  "approval.revoke": "Client approval revoked",
  "legal.approve": "Legal page approved",
  "product.approve": "Product approved",
  "media.upload": "Media uploaded",
  "media.update": "Media updated",
  "media.delete": "Media deleted",
  "enquiry.status": "Enquiry status changed",
  "enquiry.note": "Enquiry note added",
  "enquiry.export": "Enquiries exported",
  "enquiry.delete": "Enquiry deleted",
}

const ENTITY_LABELS: Record<string, string> = {
  page_section: "Page section",
  service: "Service",
  service_category: "Category",
  project: "Project",
  proof_item: "Proof item",
  faq: "FAQ",
  legal_page: "Legal page",
  site_settings: "Site settings",
  media: "Media file",
  enquiry: "Enquiry",
  user: "Staff member",
  invite: "Invite",
  approval: "Client approval",
}

function titleCaseWords(value: string): string {
  const words = value.replaceAll("_", " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function actionLabel(action: string): string {
  const mapped = ACTION_LABELS[action]
  if (mapped) return mapped

  const last = action.includes(".") ? action.slice(action.lastIndexOf(".") + 1) : action
  return titleCaseWords(last)
}

function entityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? titleCaseWords(entityType)
}

function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined) return "—"
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (Array.isArray(value)) return value.map(formatChangeValue).join(", ")
  return JSON.stringify(value)
}

const DATE_FILTERS = [
  { value: "all", label: "All time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const

/** The `from` date for a "last N days" filter, as `yyyy-mm-dd`. */
function periodFrom(value: string): string | undefined {
  if (value === "all") return undefined

  const date = new Date()
  date.setUTCDate(date.getUTCDate() - Number(value))

  return date.toISOString().slice(0, 10)
}

/** Colour by action family, so a scan separates content from access changes. */
function actionTone(action: string): Tone {
  if (action.startsWith("auth.")) return "neutral"
  if (action.startsWith("user.") || action.includes("user")) return "danger"
  if (action.startsWith("approval.")) return "warning"
  return "info"
}

function entityHref(entityType: string, entityId: string | null): string | null {
  if (!entityId) return null

  const type = entityType.replaceAll("_", "-")

  if (type.startsWith("project")) return `/projects/${entityId}`
  if (type.startsWith("proof")) return "/proof"
  if (type.startsWith("faq")) return "/faqs"
  if (type.startsWith("service")) return "/services"
  if (type.startsWith("legal")) return "/legal"
  if (type.startsWith("media")) return "/media"
  if (type.startsWith("user")) return "/users"
  if (type.startsWith("enquir")) return "/enquiries"
  if (type.startsWith("page-section")) return "/sections"

  return null
}

export function AuditScreen({
  initialEntries,
  initialCursor,
}: {
  initialEntries: AuditEntry[]
  initialCursor: string | null
}) {
  const [query, setQuery] = useState("")
  const [idSearch, setIdSearch] = useState(false)
  const [entityType, setEntityType] = useState("all")
  const [actor, setActor] = useState("all")
  const [action, setAction] = useState("all")
  const [period, setPeriod] = useState<string>("all")
  const [selected, setSelected] = useState<AuditEntry | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const reduceMotion = useReducedMotion()

  const queryKey = useMemo(
    () =>
      queryKeys.audit.list({
        actor_id: actor !== "all" && actor !== "system" ? actor : undefined,
        entity_type: entityType !== "all" ? entityType : undefined,
        from: periodFrom(period),
      }),
    [actor, entityType, period],
  )
  const filterless = actor === "all" && entityType === "all" && period === "all"

  const { data, error, isFetchingNextPage, isPlaceholderData, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey,
      queryFn: async ({ pageParam }) =>
        unwrapResult(
          await loadAuditPage({
            actorId: actor !== "all" && actor !== "system" ? actor : undefined,
            entityType: entityType !== "all" ? entityType : undefined,
            from: periodFrom(period),
            cursor: pageParam,
          }),
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      initialData: filterless
        ? { pages: [{ items: initialEntries, nextCursor: initialCursor }], pageParams: [null] }
        : undefined,
      placeholderData: keepPreviousData,
      refetchOnWindowFocus: true,
    })

  const entries = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data])
  // Dim only while a filter change shows the previous page's placeholder.
  const refreshing = isPlaceholderData
  const loadingMore = isFetchingNextPage
  const loadError = error ? error.message : null

  const optionEntries = [...initialEntries, ...entries]
  const entityTypes = Array.from(new Set(optionEntries.map((entry) => entry.entity_type))).sort()
  const entityOptions = [
    { value: "all", label: "All entities" },
    ...entityTypes.map((type) => ({ value: type, label: entityLabel(type) })),
  ]

  const actors = new Map<string, string>()
  for (const entry of optionEntries) {
    if (entry.actor) actors.set(entry.actor.id, entry.actor.name)
  }
  const actorOptions = [
    { value: "all", label: "All actors" },
    ...(optionEntries.some((entry) => !entry.actor) ? [{ value: "system", label: "System" }] : []),
    ...Array.from(actors, ([id, name]) => ({ value: id, label: name })).sort((left, right) =>
      left.label.localeCompare(right.label),
    ),
  ]

  const actions = Array.from(new Set(optionEntries.map((entry) => entry.action))).sort()
  const actionOptions = [
    { value: "all", label: "All actions" },
    ...actions.map((name) => ({ value: name, label: actionLabel(name) })),
  ]

  const search = query.trim().toLowerCase()
  // The contract has no free-text audit search, so the box, the action filter
  // and System scan the loaded pages; the other filters run on the server.
  // shortcut: search covers loaded entries only, add a `q` param when needed.
  const visible = entries.filter((entry) => {
    const haystack =
      `${actionLabel(entry.action)} ${entityLabel(entry.entity_type)} ${entry.summary} ${entry.actor?.name ?? ""}`.toLowerCase()
    const matchesQuery =
      search.length === 0 ||
      (idSearch
        ? (entry.entity_id ?? "").toLowerCase().includes(search)
        : haystack.includes(search))

    return (
      matchesQuery &&
      (action === "all" || entry.action === action) &&
      (actor !== "system" || !entry.actor)
    )
  })
  const filtersActive =
    query.trim().length > 0 ||
    idSearch ||
    entityType !== "all" ||
    actor !== "all" ||
    action !== "all" ||
    period !== "all"

  function changeActor(value: string) {
    setActor(value)
    setSelected(null)
  }

  function changeEntityType(value: string) {
    setEntityType(value)
    setSelected(null)
  }

  function changePeriod(value: string) {
    setPeriod(value)
    setSelected(null)
  }

  function toggleIdSearch() {
    if (idSearch) {
      // A UUID left in the box would match nothing in normal search.
      setIdSearch(false)
      setQuery("")
    } else {
      // Keep a pasted UUID, but drop a free-text term that cannot be an id.
      if (!/^[0-9a-f-]*$/i.test(query.trim())) setQuery("")
      setIdSearch(true)
    }

    searchRef.current?.focus()
  }

  function clearFilters() {
    setQuery("")
    setIdSearch(false)
    setEntityType("all")
    setActor("all")
    setAction("all")
    setPeriod("all")
    setSelected(null)
  }

  const selectedHref = selected ? entityHref(selected.entity_type, selected.entity_id) : null

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Audit log"
        description="Twelve months of administrative actions. Metadata only: never message contents, note bodies or raw email addresses."
        meta={hasNextPage ? `${entries.length} loaded` : `${entries.length} entries`}
      />

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <div className="relative z-0 max-w-sm min-w-0 flex-1 focus-within:z-10">
          {idSearch ? (
            <Fingerprint
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-primary"
            />
          ) : (
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
          )}
          <Input
            ref={searchRef}
            value={query}
            aria-label="Search the audit log"
            aria-keyshortcuts="Shift+K"
            data-page-search
            placeholder={idSearch ? "Search entity ID" : "Search action, summary or actor"}
            className="pr-24 pl-10"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            aria-pressed={idSearch}
            aria-label={idSearch ? "Exit entity ID search" : "Search entity IDs only"}
            title={idSearch ? "Exit entity ID search" : "Search entity IDs only"}
            onClick={toggleIdSearch}
            className={cn(
              "absolute top-1/2 right-1.5 flex h-7 -translate-y-1/2 items-center gap-1 rounded-full px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              idSearch
                ? "bg-primary/10 text-primary hover:bg-primary/15"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {idSearch ? (
              <X aria-hidden="true" className="size-3.5" />
            ) : (
              <Fingerprint aria-hidden="true" className="size-3.5" />
            )}
            ID
          </button>
        </div>
        <Select
          items={actorOptions}
          value={actor}
          onValueChange={(next) => {
            if (next) changeActor(next)
          }}
        >
          <SelectTrigger aria-label="Filter by actor" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {actorOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={actionOptions}
          value={action}
          onValueChange={(next) => {
            if (next) setAction(next)
          }}
        >
          <SelectTrigger aria-label="Filter by action" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {actionOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={entityOptions}
          value={entityType}
          onValueChange={(next) => {
            if (next) changeEntityType(next)
          }}
        >
          <SelectTrigger aria-label="Filter by entity" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {entityOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={DATE_FILTERS.map((option) => ({ value: option.value, label: option.label }))}
          value={period}
          onValueChange={(next) => {
            if (next) changePeriod(next)
          }}
        >
          <SelectTrigger aria-label="Filter by date" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_FILTERS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loadError ? <InlineAlert className="mt-4">{loadError}</InlineAlert> : null}

      {visible.length === 0 ? (
        <EmptyState
          icon={Search}
          tone="neutral"
          title={entries.length === 0 ? "No audit entries yet" : "No audit entries match"}
          description={
            entries.length === 0
              ? "Actions taken in the admin panel are recorded here."
              : hasNextPage
                ? "No loaded entries match. Load more to search older entries."
                : "Try another actor, action, entity or date range."
          }
          className="mt-6"
          action={
            filtersActive ? (
              <Button type="button" variant="outline" onClick={clearFilters}>
                <X aria-hidden="true" className="size-4" />
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div
            aria-busy={refreshing}
            className={cn(
              "mt-5 overflow-hidden rounded-2xl bg-card shadow-card transition-opacity",
              refreshing && "opacity-60",
            )}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[190px]">When</TableHead>
                  <TableHead className="w-[150px]">Actor</TableHead>
                  <TableHead className="w-[210px]">Action</TableHead>
                  <TableHead className="w-[160px]">Entity</TableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence initial={false} mode="popLayout">
                  {visible.map((entry) => (
                    <motion.tr
                      key={entry.id}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{
                        duration: reduceMotion ? 0.1 : 0.16,
                        ease: reduceMotion ? "easeOut" : [0.16, 1, 0.3, 1],
                      }}
                      className="cursor-pointer border-b border-border/70 transition-colors hover:bg-muted/40"
                      onClick={() => setSelected(entry)}
                    >
                      <TableCell className="text-muted-foreground tabular-nums">
                        {formatDateTime(entry.created_at)}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <PersonAvatar name={entry.actor?.name ?? "System"} size="sm" />
                          <span className="truncate">{entry.actor?.name ?? "System"}</span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex max-w-[200px] items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-sm",
                            toneSoft[actionTone(entry.action)],
                          )}
                        >
                          {actionLabel(entry.action)}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entityLabel(entry.entity_type)}
                      </TableCell>
                      <TableCell className="max-w-[420px] text-pretty">{entry.summary}</TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Open details"
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelected(entry)
                          }}
                        >
                          <ChevronRight aria-hidden="true" className="size-4" />
                        </Button>
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
          </div>

          {hasNextPage ? (
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={loadingMore || refreshing}
                onClick={() => void fetchNextPage()}
              >
                {loadingMore ? "Loading…" : "Load more entries"}
              </Button>
            </div>
          ) : null}
        </>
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
                <SheetTitle className="truncate pr-8">{selected.summary}</SheetTitle>
                <SheetDescription>
                  {formatDateTime(selected.created_at)} · {selected.actor?.name ?? "System"}
                </SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-4">
                <dl className="grid gap-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Action</dt>
                    <dd className="mt-1">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm",
                          toneSoft[actionTone(selected.action)],
                        )}
                      >
                        {actionLabel(selected.action)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Entity</dt>
                    <dd className="mt-1 font-medium">{entityLabel(selected.entity_type)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Entity ID</dt>
                    <dd className="mt-1 font-mono text-sm">{selected.entity_id ?? "—"}</dd>
                  </div>
                </dl>

                <div className="mt-6">
                  <p className="mb-2 text-sm text-muted-foreground">Changes</p>
                  <dl className="grid gap-2 rounded-lg bg-muted/40 p-4 text-sm ring-1 ring-border">
                    {Object.entries(selected.changes).map(([key, value]) => (
                      <div
                        key={key}
                        className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3"
                      >
                        <dt className="text-muted-foreground">{titleCaseWords(key)}</dt>
                        <dd className="min-w-0 break-words">{formatChangeValue(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm text-muted-foreground">
                      Technical details
                    </summary>
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-muted/40 p-4 font-mono text-sm ring-1 ring-border">
                      {JSON.stringify(selected.changes, null, 2)}
                    </pre>
                  </details>
                </div>

                {selectedHref ? (
                  <Link
                    href={selectedHref}
                    className={cn(buttonVariants({ variant: "outline" }), "mt-6")}
                  >
                    <ExternalLink aria-hidden="true" className="size-4" />
                    Open details
                  </Link>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
