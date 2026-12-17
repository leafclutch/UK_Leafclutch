"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BadgeCheck, ExternalLink, FileText, ShieldCheck, ShieldOff, X } from "lucide-react"
import { useState } from "react"

import { useSession } from "@/components/providers/session-provider"
import { Chip } from "@/components/shared/chip"
import {
  DetailHeader,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/shared/detail-panel"
import { EmptyState } from "@/components/shared/empty-state"
import { ExpiryMeter } from "@/components/shared/expiry-meter"
import { FilterPill } from "@/components/shared/filter-pill"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ApprovalDialog } from "@/features/approvals/approval-dialog"
import {
  APPROVAL_FILTERS,
  STATE_META,
  currentApproval,
  targetState,
  type ApprovalFilter,
  type TargetState,
} from "@/features/approvals/approval-state"
import { useActionToast } from "@/hooks/use-action-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { loadApprovalsAction, revokeApprovalAction } from "@/lib/actions/approvals"
import { unwrapResult } from "@/lib/actions/result"
import type { ApprovalTarget } from "@/lib/api/approvals"
import { queryKeys } from "@/lib/api/query-keys"
import type { Approval, Media } from "@/lib/api/types"
import { daysLeft, formatDate } from "@/lib/time"

type Row = {
  target: ApprovalTarget
  approval: Approval | null
  state: TargetState
  days: number | null
}

function kindOf(target: ApprovalTarget): string {
  return target.collection === "projects" ? "Project" : "Proof item"
}

function StateChip({ state }: { state: TargetState }) {
  const meta = STATE_META[state]

  return (
    <Chip tone={meta.tone} dot>
      {meta.label}
    </Chip>
  )
}

function windowText(approval: Approval | null): string {
  if (!approval) return "Not recorded"

  return `${formatDate(approval.approved_on)} → ${formatDate(approval.expires_on, "No expiry")}`
}

export function ApprovalsScreen({
  approvals: initialApprovals,
  targets,
  evidence,
  initialRecordId,
}: {
  approvals: Approval[]
  targets: ApprovalTarget[]
  evidence: Media[]
  initialRecordId?: string
}) {
  const queryClient = useQueryClient()
  const approvalsKey = queryKeys.approvals.lists()
  const { data: approvalsData } = useQuery({
    queryKey: approvalsKey,
    queryFn: async () => unwrapResult(await loadApprovalsAction()),
    initialData: initialApprovals,
    // A watched queue: poll once a minute and refresh when the tab is focused.
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
  const approvals = approvalsData ?? initialApprovals

  const { role } = useSession()
  const isAdmin = role === "admin"

  const rows: Row[] = targets.map((target) => {
    const approval = currentApproval(approvals, target.versionId)

    return {
      target,
      approval,
      state: targetState(approval),
      days: approval && !approval.revoked_at ? daysLeft(approval.expires_on) : null,
    }
  })

  const [filter, setFilter] = useState<ApprovalFilter>(() =>
    rows.some((row) => row.state === "needs_approval") ? "needs_approval" : "all",
  )
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Row | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState<{ approval: Approval; title: string } | null>(
    null,
  )
  const [dialog, setDialog] = useState<{ targetId: string; approval: Approval | null } | null>(
    () => {
      // Recording an approval is admin-only; editors deep-linking here get the queue, not the form.
      if (!isAdmin) return null

      const initial = targets.find((entry) => entry.id === initialRecordId)
      if (!initial) return null

      return {
        targetId: initial.id,
        approval: currentApproval(initialApprovals, initial.versionId),
      }
    },
  )
  const [uploaded, setUploaded] = useState<Media[]>([])
  const [pending, setPending] = useState(false)
  const { trackResult } = useActionToast()
  const reduceMotion = useReducedMotion()

  const allEvidence = [...uploaded, ...evidence]
  const evidenceById = new Map(allEvidence.map((record) => [record.id, record]))
  const contacts = [...new Set(approvals.map((approval) => approval.approved_by).filter(Boolean))]

  const counts: Record<ApprovalFilter, number> = {
    all: rows.length,
    needs_approval: 0,
    expiring: 0,
    active: 0,
    inactive: 0,
  }
  for (const row of rows) counts[row.state] += 1

  const needle = search.trim().toLowerCase()
  const visible = rows.filter((row) => {
    if (filter !== "all" && row.state !== filter) return false
    if (!needle) return true

    return `${row.target.title} ${row.target.meta} ${row.approval?.approved_by ?? ""}`
      .toLowerCase()
      .includes(needle)
  })

  function openDialog(targetId: string, approval: Approval | null) {
    setDialog({ targetId, approval })
  }

  function handleRecorded(approval: Approval) {
    queryClient.setQueryData<Approval[]>(approvalsKey, (current) => [approval, ...(current ?? [])])
    setDialog(null)
  }

  async function revoke() {
    if (!confirmRevoke || pending) return

    setPending(true)

    const result = await trackResult(
      revokeApprovalAction({ id: confirmRevoke.approval.id, path: "/approvals" }),
      {
        pending: `Revoking approval for ${confirmRevoke.title}…`,
        success: `Approval revoked for ${confirmRevoke.title}`,
      },
    )
    const revoked = confirmRevoke
    setPending(false)
    setConfirmRevoke(null)

    if (!result.ok) return

    queryClient.setQueryData<Approval[]>(approvalsKey, (current) =>
      (current ?? []).map((entry) => (entry.id === revoked.approval.id ? result.data : entry)),
    )
  }

  function evidenceLink(approval: Approval | null) {
    if (!approval) return <span className="text-sm text-muted-foreground">—</span>

    const file = evidenceById.get(approval.evidence_media_id)

    if (!file) return <span className="text-sm text-muted-foreground">Removed</span>

    return (
      <a
        href={`/api/admin/media/${file.id}/file`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex max-w-[180px] items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        <FileText aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">{file.original_filename}</span>
      </a>
    )
  }

  function actions(row: Row) {
    if (!isAdmin) return null

    const approval = row.approval

    if (row.state === "active" && approval) {
      return (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => setConfirmRevoke({ approval, title: row.target.title })}
        >
          <ShieldOff aria-hidden="true" className="size-4" />
          Revoke
        </Button>
      )
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => openDialog(row.target.id, row.approval)}
      >
        <ShieldCheck aria-hidden="true" className="size-4" />
        {row.state === "needs_approval" ? "Record" : "Renew"}
      </Button>
    )
  }

  const selectedEvidence = selected?.approval
    ? evidenceById.get(selected.approval.evidence_media_id)
    : undefined

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Client approvals"
        description="Written permission to publish a project or a proof item. Publishing needs an active approval on the exact version."
        actions={
          isAdmin ? (
            <Button type="button" onClick={() => openDialog("", null)}>
              <ShieldCheck aria-hidden="true" className="size-4" />
              Record approval
            </Button>
          ) : undefined
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {APPROVAL_FILTERS.map((option) => (
            <FilterPill
              key={option.value}
              active={filter === option.value}
              layoutId="approval-status-pill"
              reduceMotion={reduceMotion}
              count={counts[option.value]}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </FilterPill>
          ))}
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Search approvals"
          placeholder="Search records"
          className="w-full sm:w-64"
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={BadgeCheck}
          title={targets.length === 0 ? "Nothing to approve yet" : "Nothing matches"}
          description={
            targets.length === 0
              ? "Projects and proof items with a draft will appear here."
              : "Try another status or clear the search."
          }
          className="mt-6"
          action={
            targets.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFilter("all")
                  setSearch("")
                }}
              >
                <X aria-hidden="true" className="size-4" />
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="@container mt-6">
          <div className="hidden overflow-hidden rounded-2xl bg-card shadow-card @3xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[240px] pl-5">Record</TableHead>
                  <TableHead className="w-[160px]">Client contact</TableHead>
                  <TableHead className="w-[220px]">Window</TableHead>
                  <TableHead className="w-[140px]">Days left</TableHead>
                  <TableHead className="w-[180px]">Evidence</TableHead>
                  <TableHead className="w-[140px]">State</TableHead>
                  {isAdmin ? <TableHead className="w-28 pr-5" /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row.target.id} className="transition-colors hover:bg-muted/40">
                    <TableCell className="max-w-[240px] pl-5">
                      <button
                        type="button"
                        onClick={() => setSelected(row)}
                        className="block max-w-full truncate rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                      >
                        {row.target.title}
                      </button>
                      <p className="truncate text-sm text-muted-foreground">{kindOf(row.target)}</p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.approval?.approved_by ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {windowText(row.approval)}
                    </TableCell>
                    <TableCell>
                      {row.approval && !row.approval.revoked_at ? (
                        <ExpiryMeter days={row.days} />
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{evidenceLink(row.approval)}</TableCell>
                    <TableCell>
                      <StateChip state={row.state} />
                    </TableCell>
                    {isAdmin ? (
                      <TableCell className="pr-5 text-right">{actions(row)}</TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-3 @3xl:hidden">
            {visible.map((row) => (
              <article
                key={row.target.id}
                className="rounded-2xl bg-card p-4 shadow-card ring-1 ring-border/50 ring-inset"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelected(row)}
                      className="block max-w-full truncate rounded-sm text-left text-[15px] font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    >
                      {row.target.title}
                    </button>
                    <p className="text-sm text-muted-foreground">{kindOf(row.target)}</p>
                  </div>
                  <StateChip state={row.state} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Contact</dt>
                    <dd className="truncate">{row.approval?.approved_by ?? "—"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Days left</dt>
                    <dd>
                      {row.approval && !row.approval.revoked_at ? (
                        <ExpiryMeter days={row.days} />
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-muted-foreground">Window</dt>
                    <dd className="tabular-nums">{windowText(row.approval)}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-muted-foreground">Evidence</dt>
                    <dd className="truncate">{evidenceLink(row.approval)}</dd>
                  </div>
                </dl>

                {isAdmin ? <div className="mt-3 flex justify-end">{actions(row)}</div> : null}
              </article>
            ))}
          </div>
        </div>
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) setSelected(null)
        }}
      >
        <SheetContent className="overflow-hidden data-[side=right]:sm:max-w-[480px]">
          {selected ? (
            <>
              <DetailHeader
                media={
                  <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <ShieldCheck aria-hidden="true" className="size-5" />
                  </span>
                }
                title={selected.target.title}
                subtitle={`${kindOf(selected.target)} approval`}
                chips={<StateChip state={selected.state} />}
              />

              <div className="min-h-0 flex-1 overflow-y-auto">
                {selected.approval ? (
                  <>
                    <DetailSection title="Permission">
                      <DetailRows>
                        <DetailRow label="Approved by">{selected.approval.approved_by}</DetailRow>
                        <DetailRow label="Approved on">
                          {formatDate(selected.approval.approved_on)}
                        </DetailRow>
                        <DetailRow label="Expires">
                          {formatDate(selected.approval.expires_on, "No expiry")}
                        </DetailRow>
                        <DetailRow label="Record">{kindOf(selected.target)}</DetailRow>
                      </DetailRows>
                    </DetailSection>

                    <DetailSection title="Evidence">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <FileText aria-hidden="true" className="size-4 text-muted-foreground" />
                        {selectedEvidence?.original_filename ?? "Evidence removed"}
                      </p>
                      {selectedEvidence ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {selectedEvidence.mime_type} ·{" "}
                          {Math.round(selectedEvidence.byte_size / 1000)} kB · uploaded{" "}
                          {formatDate(selectedEvidence.created_at)}
                        </p>
                      ) : null}
                      {selectedEvidence ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          className="mt-3"
                          render={
                            <a
                              href={`/api/admin/media/${selectedEvidence.id}/file`}
                              target="_blank"
                              rel="noreferrer"
                            />
                          }
                        >
                          <ExternalLink aria-hidden="true" className="size-4" />
                          Open evidence
                        </Button>
                      ) : null}
                    </DetailSection>

                    <DetailSection>
                      <p className="rounded-lg bg-muted/40 p-4 text-sm text-pretty text-muted-foreground">
                        The permission is stored privately and opens through a short-lived signed
                        link.
                      </p>
                    </DetailSection>
                  </>
                ) : (
                  <DetailSection title="No approval recorded">
                    <p className="text-sm text-pretty text-muted-foreground">
                      Record a client approval before this record can be published.
                    </p>
                    {isAdmin ? (
                      <Button
                        type="button"
                        className="mt-3"
                        onClick={() => {
                          const targetId = selected.target.id
                          setSelected(null)
                          openDialog(targetId, null)
                        }}
                      >
                        <ShieldCheck aria-hidden="true" className="size-4" />
                        Record approval
                      </Button>
                    ) : null}
                  </DetailSection>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {dialog ? (
        <ApprovalDialog
          key={`${dialog.targetId}:${dialog.approval?.id ?? "new"}`}
          targets={targets}
          evidence={allEvidence}
          contacts={contacts}
          initialTargetId={dialog.targetId}
          renewing={dialog.approval}
          onClose={() => setDialog(null)}
          onRecorded={handleRecorded}
          onUploaded={(media) => setUploaded((current) => [media, ...current])}
        />
      ) : null}

      <Dialog
        open={confirmRevoke !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmRevoke(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke this approval?</DialogTitle>
            <DialogDescription>
              The public item hides on the next read, and publishing needs a new approval.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmRevoke(null)}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={revoke}>
              <ShieldOff aria-hidden="true" className="size-4" />
              {pending ? "Revoking…" : "Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
