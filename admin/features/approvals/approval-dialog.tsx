"use client"

import { Check, FileText, Search, ShieldCheck, Upload, X } from "lucide-react"
import { useRef, useState } from "react"

import { DatePicker } from "@/components/shared/date-picker"
import { InlineAlert } from "@/components/shared/inline-alert"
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
import { useActionToast } from "@/hooks/use-action-toast"
import { recordApproval } from "@/lib/actions/approvals"
import type { ApprovalTarget } from "@/lib/api/approvals"
import type { Approval, ApprovalCreate, Media } from "@/lib/api/types"
import { ACCEPTED_MEDIA_TYPES } from "@/lib/media-types"
import { addMonths, formatDate, londonToday, monthsBetween } from "@/lib/time"
import { cn } from "@/lib/utils"

const PRESETS = [
  { value: "none", label: "No expiry" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
  { value: "24", label: "24 months" },
  { value: "custom", label: "Custom" },
] as const

type Preset = (typeof PRESETS)[number]["value"]

const PRESET_MONTHS: Record<Preset, number | null> = {
  none: null,
  "6": 6,
  "12": 12,
  "24": 24,
  custom: null,
}

/** Reuse the term of the approval being renewed, so a renewal is one date change. */
function termPreset(approval: Approval): Preset {
  if (!approval.expires_on) return "none"

  const months = monthsBetween(approval.approved_on, approval.expires_on)

  if (months === 6) return "6"
  if (months === 12) return "12"
  if (months === 24) return "24"

  return "custom"
}

/** Red asterisk on a field the form cannot submit without. */
function RequiredMark() {
  return (
    <>
      <span aria-hidden="true" className="text-destructive">
        *
      </span>
      <span className="sr-only">(required)</span>
    </>
  )
}

/**
 * Record or renew a client approval on one surface: record, contact, window and
 * evidence. Evidence can be uploaded here, so the flow never leaves the page.
 */
export function ApprovalDialog({
  targets,
  evidence,
  contacts,
  initialTargetId,
  renewing,
  onClose,
  onRecorded,
  onUploaded,
}: {
  targets: ApprovalTarget[]
  evidence: Media[]
  contacts: string[]
  initialTargetId: string
  renewing: Approval | null
  onClose: () => void
  onRecorded: (approval: Approval) => void
  onUploaded: (media: Media) => void
}) {
  const [targetId, setTargetId] = useState(initialTargetId)
  const [recordQuery, setRecordQuery] = useState("")
  const [approvedBy, setApprovedBy] = useState(renewing?.approved_by ?? "")
  const [approvedOn, setApprovedOn] = useState(londonToday())
  const [preset, setPreset] = useState<Preset>(() => (renewing ? termPreset(renewing) : "12"))
  const [customExpiry, setCustomExpiry] = useState(() =>
    renewing && termPreset(renewing) === "custom" ? (renewing.expires_on ?? "") : "",
  )
  const [evidenceId, setEvidenceId] = useState(renewing?.evidence_media_id ?? "")
  const [files, setFiles] = useState<Media[]>(evidence)
  const [evidenceQuery, setEvidenceQuery] = useState("")
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const { trackResult } = useActionToast()

  const target = targets.find((entry) => entry.id === targetId)
  const chosenEvidence = files.find((file) => file.id === evidenceId)

  const months = PRESET_MONTHS[preset]
  const expiresOn =
    preset === "none"
      ? ""
      : preset === "custom"
        ? customExpiry
        : approvedOn && months !== null
          ? addMonths(approvedOn, months)
          : ""

  const expiresBeforeStart = Boolean(expiresOn) && Boolean(approvedOn) && expiresOn < approvedOn
  const canSubmit =
    Boolean(target) &&
    Boolean(chosenEvidence) &&
    approvedBy.trim().length > 0 &&
    approvedOn.length > 0 &&
    !expiresBeforeStart &&
    !pending &&
    !uploading

  const recordNeedle = recordQuery.trim().toLowerCase()
  const matchingTargets = recordNeedle
    ? targets.filter((entry) => `${entry.title} ${entry.meta}`.toLowerCase().includes(recordNeedle))
    : targets

  const evidenceNeedle = evidenceQuery.trim().toLowerCase()
  const matchingFiles = evidenceNeedle
    ? files.filter((file) => file.original_filename.toLowerCase().includes(evidenceNeedle))
    : files

  async function upload(file: File) {
    setUploading(true)
    setError(null)

    const form = new FormData()
    form.set("file", file)
    form.set("visibility", "private")

    try {
      const response = await fetch("/api/admin/media/upload", { method: "POST", body: form })
      const body = (await response.json().catch(() => null)) as
        Media | { error?: { message?: string } } | null

      if (!response.ok) {
        throw new Error(
          (body as { error?: { message?: string } } | null)?.error?.message ??
            "That file could not be uploaded.",
        )
      }

      const media = body as Media
      setFiles((current) => [media, ...current])
      setEvidenceId(media.id)
      setEvidenceQuery("")
      onUploaded(media)
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "That file could not be uploaded.",
      )
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ""
    }
  }

  async function submit() {
    if (!target || !canSubmit) return

    setPending(true)
    setError(null)

    const common = {
      approved_by: approvedBy.trim(),
      approved_on: approvedOn,
      expires_on: expiresOn || null,
      evidence_media_id: evidenceId,
    }
    const approval: ApprovalCreate =
      target.collection === "projects"
        ? { ...common, project_version_id: target.versionId, proof_item_version_id: null }
        : { ...common, project_version_id: null, proof_item_version_id: target.versionId }
    const result = await trackResult(recordApproval({ approval, path: "/approvals" }), {
      pending: `Recording approval for ${target.title}…`,
      success: `Approval recorded for ${target.title}`,
    })

    setPending(false)

    if (result.ok) onRecorded(result.data)
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        // A slow save must not be dismissed (Escape/backdrop) mid-submit.
        if (!next && !pending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[min(90vh,52rem)] max-w-xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 pt-6 pb-4">
          <DialogTitle>
            {renewing ? "Renew client approval" : "Record a client approval"}
          </DialogTitle>
          <DialogDescription>
            One active approval per version. Recording a new one revokes the previous record.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label className="gap-1">
                Record
                <RequiredMark />
              </Label>
              {target ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{target.title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {target.collection === "projects" ? "Project" : "Proof item"}
                      {target.meta ? ` · ${target.meta}` : ""}
                    </p>
                  </div>
                  {renewing ? null : (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setTargetId("")}>
                      Change
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={recordQuery}
                      aria-label="Search records"
                      placeholder="Search projects and proof"
                      className="pl-10"
                      onChange={(event) => setRecordQuery(event.target.value)}
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto rounded-lg border">
                    {matchingTargets.length === 0 ? (
                      <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                        No records with a draft match that search.
                      </p>
                    ) : (
                      matchingTargets.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setTargetId(entry.id)}
                          className="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left transition-colors outline-none first:rounded-t-lg last:rounded-b-lg hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/40"
                        >
                          <span className="w-full truncate text-[15px] font-medium">
                            {entry.title}
                          </span>
                          <span className="w-full truncate text-sm text-muted-foreground">
                            {entry.collection === "projects" ? "Project" : "Proof item"}
                            {entry.meta ? ` · ${entry.meta}` : ""}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="approval-by" className="gap-1">
                  Client contact
                  <RequiredMark />
                </Label>
                <Input
                  id="approval-by"
                  list="approval-contacts"
                  value={approvedBy}
                  maxLength={200}
                  required
                  placeholder="Who gave the permission"
                  onChange={(event) => setApprovedBy(event.target.value)}
                />
                <datalist id="approval-contacts">
                  {contacts.map((contact) => (
                    <option key={contact} value={contact} />
                  ))}
                </datalist>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="approval-on" className="gap-1">
                  Approved on
                  <RequiredMark />
                </Label>
                <DatePicker id="approval-on" value={approvedOn} required onChange={setApprovedOn} />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Expires</Label>
              <div role="group" aria-label="Approval term" className="flex flex-wrap gap-1.5">
                {PRESETS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={preset === option.value}
                    onClick={() => setPreset(option.value)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                      preset === option.value
                        ? "border-transparent bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {preset === "custom" ? (
                <DatePicker
                  value={customExpiry}
                  min={approvedOn || undefined}
                  placeholder="Pick the expiry date"
                  onChange={setCustomExpiry}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {expiresOn ? `Expires ${formatDate(expiresOn)}` : "The permission has no expiry."}
                </p>
              )}
              {expiresBeforeStart ? (
                <p role="alert" className="text-sm text-destructive">
                  The expiry cannot be before the approval date.
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <Label className="gap-1">
                  Evidence
                  <RequiredMark />
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload aria-hidden="true" className="size-4" />
                  {uploading ? "Uploading…" : "Upload new"}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPTED_MEDIA_TYPES.join(",")}
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) upload(file)
                  }}
                />
              </div>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={evidenceQuery}
                  aria-label="Search private files"
                  placeholder="Search private files"
                  className="pl-10"
                  onChange={(event) => setEvidenceQuery(event.target.value)}
                />
              </div>
              <div className="max-h-40 overflow-y-auto rounded-lg border">
                {matchingFiles.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No private files yet. Upload the permission above.
                  </p>
                ) : (
                  matchingFiles.map((file) => {
                    const active = file.id === evidenceId

                    return (
                      <button
                        key={file.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setEvidenceId(file.id)}
                        className={cn(
                          "flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors outline-none first:rounded-t-lg last:rounded-b-lg focus-visible:ring-[3px] focus-visible:ring-ring/40",
                          active ? "bg-muted/60" : "hover:bg-muted/50",
                        )}
                      >
                        <FileText
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">
                            {file.original_filename}
                          </span>
                          <span className="block truncate text-sm text-muted-foreground">
                            {file.mime_type}
                          </span>
                        </span>
                        {active ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
                      </button>
                    )
                  })
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                The signed permission or email, stored privately. Only private files can be
                attached.
              </p>
            </div>

            {error ? <InlineAlert>{error}</InlineAlert> : null}
          </div>
        </div>

        <DialogFooter className="shrink-0 flex-row items-center justify-end border-t bg-muted/30 px-6 py-4">
          <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
            Cancel
          </Button>
          <Button type="button" disabled={!canSubmit} onClick={submit}>
            <ShieldCheck aria-hidden="true" className="size-4" />
            {pending ? "Recording…" : renewing ? "Renew approval" : "Record approval"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
