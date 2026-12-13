"use client"

import {
  ArrowRight,
  KeyRound,
  Mail,
  Plus,
  Search,
  Send,
  ShieldOff,
  UserPlus,
  UserRoundCheck,
  UserRoundX,
  X,
  Save,
  Undo2,
} from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useEffect, useRef, useState } from "react"
import { Chip } from "@/components/shared/chip"
import { DataTable } from "@/components/shared/data-table"
import {
  DetailHeader,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/shared/detail-panel"
import { useSession } from "@/components/providers/session-provider"
import { EmptyState } from "@/components/shared/empty-state"
import { FilterPill } from "@/components/shared/filter-pill"
import { PageHeader } from "@/components/shared/page-header"
import { PersonAvatar } from "@/components/shared/person-avatar"
import { RowAction } from "@/components/shared/row-action"
import { SearchInput } from "@/components/shared/search-input"
import { ViewTabs } from "@/components/shared/view-tabs"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetFooter } from "@/components/ui/sheet"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { INVITE_FIELDS, USER_FIELDS } from "@/config/user-fields"
import { FieldGroupForm } from "@/features/content/field-group-form"
import { useActionToast } from "@/hooks/use-action-toast"
import {
  inviteUser,
  loadUser,
  resendInviteAction,
  resetUserMfaAction,
  resetUserPasswordAction,
  revokeInviteAction,
  saveUser,
} from "@/lib/actions/users"
import type { AdminInvite, AdminInviteWithStatus, AdminUser, InviteStatus } from "@/lib/api/types"
import { asBoolean, asString, cloneValues, isSameValues } from "@/lib/forms"
import { formatDate } from "@/lib/time"
import type { Tone } from "@/lib/tone"
import type { FormValues } from "@/lib/types/forms"

const VIEWS = [
  { id: "staff", label: "Staff" },
  { id: "invites", label: "Invites" },
] as const

type View = (typeof VIEWS)[number]["id"]

const INVITE_STATUSES: readonly InviteStatus[] = ["pending", "accepted", "expired", "revoked"]

const INVITE_STATUS_LABELS: Record<InviteStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  expired: "Expired",
  revoked: "Revoked",
}

const INVITE_STATUS_TONES: Record<InviteStatus, Tone> = {
  pending: "warning",
  accepted: "success",
  expired: "neutral",
  revoked: "danger",
}

function toValues(record: AdminUser): FormValues {
  return { role: record.role, disabled: Boolean(record.disabled_at) }
}

export function UsersScreen({
  users: initialUsers,
  invites: initialInvites,
}: {
  users: AdminUser[]
  invites: AdminInviteWithStatus[]
}) {
  const [view, setView] = useState<View>("staff")
  const [staff, setStaff] = useState<AdminUser[]>(initialUsers)
  const [drafts, setDrafts] = useState<Record<string, FormValues>>(() =>
    Object.fromEntries(initialUsers.map((record) => [record.id, toValues(record)])),
  )
  const [saved, setSaved] = useState<Record<string, FormValues>>(() =>
    Object.fromEntries(initialUsers.map((record) => [record.id, toValues(record)])),
  )
  const [activeId, setActiveId] = useState<string | null>(null)
  const [invites, setInvites] = useState<AdminInviteWithStatus[]>(initialInvites)
  const [inviteDraft, setInviteDraft] = useState<FormValues>({
    name: "",
    email: "",
    role: "Editor",
  })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteStatus, setInviteStatus] = useState<InviteStatus | "all">("pending")
  const [query, setQuery] = useState("")
  const [pending, setPending] = useState(false)
  const { trackResult } = useActionToast()
  const [confirmSecurity, setConfirmSecurity] = useState<"password" | "mfa" | null>(null)
  const [securityTarget, setSecurityTarget] = useState<AdminUser | null>(null)
  const [confirmInvite, setConfirmInvite] = useState<{
    action: "resend" | "revoke"
    invite: AdminInvite
  } | null>(null)
  const reduceMotion = useReducedMotion()
  const { id: sessionId } = useSession()

  const active = staff.find((record) => record.id === activeId)
  const securityUser = securityTarget ?? active
  const values = active ? drafts[active.id] : {}
  const dirty = Boolean(active) && !isSameValues(values, saved[active?.id ?? ""])
  const dirtyRef = useRef(false)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])
  const search = query.trim().toLowerCase()

  const visibleStaff = staff.filter((record) => {
    const haystack = `${record.name} ${record.email}`.toLowerCase()
    return search.length === 0 || haystack.includes(search)
  })
  const visibleInvites = invites.filter((record) => {
    if (inviteStatus !== "all" && record.status !== inviteStatus) return false
    const haystack = `${record.name} ${record.email}`.toLowerCase()
    return search.length === 0 || haystack.includes(search)
  })
  const inviteCounts: Record<InviteStatus, number> = {
    pending: 0,
    accepted: 0,
    expired: 0,
    revoked: 0,
  }
  for (const invite of invites) inviteCounts[invite.status] += 1

  function select(id: string) {
    setActiveId(id)
  }

  // The list snapshot can be minutes old, and last seen / MFA state change
  // outside this screen, so re-read the profile when the sheet opens.
  useEffect(() => {
    if (!activeId) return

    let alive = true

    void loadUser({ id: activeId }).then((result) => {
      if (!alive || !result.ok) return

      setStaff((current) =>
        current.map((record) => (record.id === result.data.id ? result.data : record)),
      )

      // The form was seeded from the list snapshot. Refresh it from the fresh
      // profile unless the editor has unsaved edits, so saving does not write a
      // stale role back over someone else's change.
      if (!dirtyRef.current) {
        const next = toValues(result.data)
        setDrafts((current) => ({ ...current, [result.data.id]: next }))
        setSaved((current) => ({ ...current, [result.data.id]: next }))
      }
    })

    return () => {
      alive = false
    }
  }, [activeId])

  async function save() {
    if (!active || pending) return

    setPending(true)

    const result = await trackResult(
      saveUser({
        id: active.id,
        patch: {
          role: asString(values.role) === "Admin" ? "Admin" : "Editor",
          disabled: asBoolean(values.disabled),
        },
        path: "/users",
      }),
      { pending: `Saving ${active.name}…`, success: `${active.name} saved` },
    )

    setPending(false)

    if (!result.ok) return

    setStaff((current) =>
      current.map((record) => (record.id === result.data.id ? result.data : record)),
    )
    setSaved((current) => ({ ...current, [active.id]: cloneValues(values) }))
  }

  function discard() {
    if (!active) return
    setDrafts((current) => ({ ...current, [active.id]: cloneValues(saved[active.id]) }))
  }

  async function toggleDisabled(record: AdminUser) {
    if (pending) return

    const next = !asBoolean(drafts[record.id]?.disabled)
    setPending(true)

    const result = await trackResult(
      saveUser({ id: record.id, patch: { disabled: next }, path: "/users" }),
      {
        pending: next ? `Disabling ${record.name}…` : `Enabling ${record.name}…`,
        success: next ? `${record.name} disabled` : `${record.name} enabled`,
      },
    )

    setPending(false)

    if (!result.ok) return

    setStaff((current) => current.map((item) => (item.id === result.data.id ? result.data : item)))
    setDrafts((current) => ({
      ...current,
      [record.id]: { ...current[record.id], disabled: next },
    }))
    setSaved((current) => ({
      ...current,
      [record.id]: { ...current[record.id], disabled: next },
    }))
  }

  async function runSecurity() {
    const user = securityTarget ?? active
    if (!user || !confirmSecurity || pending) return

    const kind = confirmSecurity
    setPending(true)

    const result = await trackResult(
      kind === "password"
        ? resetUserPasswordAction({ id: user.id, path: "/users" })
        : resetUserMfaAction({ id: user.id, path: "/users" }),
      {
        pending: kind === "password" ? "Sending reset link…" : "Resetting two-step verification…",
        success:
          kind === "password"
            ? `A password reset link was sent to ${user.email}.`
            : `${user.name} will enrol a new authenticator at their next sign-in.`,
      },
    )

    setPending(false)
    setConfirmSecurity(null)
    setSecurityTarget(null)

    if (!result.ok || kind === "password") return

    setStaff((current) =>
      current.map((record) =>
        record.id === user.id ? { ...record, mfa_enrolled_at: null } : record,
      ),
    )
  }

  async function runInvite() {
    if (!confirmInvite || pending) return

    const { action, invite } = confirmInvite
    setPending(true)

    const result = await trackResult(
      action === "resend"
        ? resendInviteAction({ id: invite.id, path: "/users" })
        : revokeInviteAction({ id: invite.id, path: "/users" }),
      {
        pending: action === "resend" ? "Resending invitation…" : "Revoking invitation…",
        success:
          action === "resend"
            ? `The invitation was sent to ${invite.email} again.`
            : `The invitation to ${invite.email} was revoked.`,
      },
    )

    setPending(false)
    setConfirmInvite(null)

    if (!result.ok || action === "resend") return

    setInvites((current) => current.filter((record) => record.id !== invite.id))
  }

  async function sendInvite() {
    const name = asString(inviteDraft.name).trim()
    const email = asString(inviteDraft.email).trim()
    if (!name || !email || pending) return

    setPending(true)

    const result = await trackResult(
      inviteUser({
        invite: {
          name,
          email,
          role: asString(inviteDraft.role) === "Admin" ? "Admin" : "Editor",
        },
        path: "/users",
      }),
      { pending: "Sending invitation…", success: `Invitation sent to ${email}` },
    )

    setPending(false)

    if (!result.ok) return

    setInvites((current) => [
      {
        id: result.data.id,
        name: result.data.name,
        email: result.data.email,
        role: result.data.role,
        expires_at: result.data.expires_at,
        created_at: result.data.created_at,
        invited_by: null,
        status: "pending",
      },
      ...current,
    ])
    setInviteDraft({ name: "", email: "", role: "Editor" })
    setInviteOpen(false)
  }

  const canInvite =
    asString(inviteDraft.name).trim().length > 0 && asString(inviteDraft.email).trim().length > 0

  return (
    <div className="mx-auto flex w-full flex-col">
      <PageHeader
        title="Users"
        description="Staff accounts, their access, and pending invitations."
        actions={
          <Button
            type="button"
            data-new-record=""
            aria-keyshortcuts="Shift+N"
            onClick={() => {
              setInviteDraft({ name: "", email: "", role: "Editor" })
              setInviteOpen(true)
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            New invite
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <SearchInput
          value={query}
          label={view === "staff" ? "Search staff" : "Search invites"}
          className="max-w-xs"
          onChange={setQuery}
        />
        <ViewTabs
          label="User views"
          views={VIEWS}
          value={view}
          onChange={(next) => {
            setView(next as View)
            setQuery("")
          }}
          panelIdPrefix="users-panel"
          counts={{ staff: staff.length, invites: invites.length }}
        />
      </div>

      <motion.div
        key={view}
        initial={reduceMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
        className="min-h-0"
      >
        <div
          role="tabpanel"
          id="users-panel-staff"
          aria-labelledby="view-tab-staff"
          hidden={view !== "staff"}
          className="mt-6"
        >
          {visibleStaff.length === 0 ? (
            <EmptyState
              icon={Search}
              tone="neutral"
              title="No staff match"
              description="Try another name or email."
              action={
                staff.length > 0 ? (
                  <Button type="button" variant="outline" onClick={() => setQuery("")}>
                    <X aria-hidden="true" className="size-4" />
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[280px]">Staff</TableHead>
                  <TableHead className="w-[120px]">Role</TableHead>
                  <TableHead className="w-[130px]">MFA</TableHead>
                  <TableHead className="w-[150px]">Added</TableHead>
                  <TableHead className="w-[130px]">Status</TableHead>
                  <TableHead className="w-[190px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence initial={false} mode="popLayout">
                  {visibleStaff.map((record) => {
                    const draft = drafts[record.id]
                    const disabled = asBoolean(draft?.disabled)
                    const role = asString(draft?.role, record.role)

                    return (
                      <motion.tr
                        key={record.id}
                        layout={!reduceMotion}
                        initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                        transition={{
                          duration: reduceMotion ? 0.12 : 0.2,
                          ease: reduceMotion ? "easeOut" : [0.16, 1, 0.3, 1],
                        }}
                        className="cursor-pointer border-b border-border/70 transition-colors hover:bg-muted/40"
                        onClick={() => select(record.id)}
                      >
                        <TableCell>
                          <span className="flex items-center gap-3">
                            <PersonAvatar name={record.name} size="sm" />
                            <span className="min-w-0">
                              <span className="block truncate text-[15px] font-medium">
                                {record.name}
                                {record.id === sessionId ? (
                                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                                    You
                                  </span>
                                ) : null}
                              </span>
                              <span className="block truncate text-sm text-muted-foreground">
                                {record.email}
                              </span>
                            </span>
                          </span>
                        </TableCell>
                        <TableCell>
                          <Chip
                            className={
                              role === "Admin"
                                ? "border-primary/20 bg-primary/10 text-primary"
                                : "border-border bg-muted text-muted-foreground"
                            }
                          >
                            {role}
                          </Chip>
                        </TableCell>
                        <TableCell>
                          <Chip
                            className={
                              record.mfa_enrolled_at
                                ? "border-success/20 bg-success/10 text-success"
                                : "border-warning/20 bg-warning/10 text-warning"
                            }
                          >
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                            {record.mfa_enrolled_at ? "Enrolled" : "Not enrolled"}
                          </Chip>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {formatDate(record.created_at)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            className={
                              disabled
                                ? "border-destructive/20 bg-destructive/10 text-destructive"
                                : "border-success/20 bg-success/10 text-success"
                            }
                          >
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                            {disabled ? "Disabled" : "Active"}
                          </Chip>
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center justify-end gap-0.5">
                            <RowAction
                              label={disabled ? "Enable" : "Disable"}
                              tone={disabled ? "success" : "danger"}
                              disabled={record.id === sessionId || pending}
                              onSelect={() => toggleDisabled(record)}
                            >
                              {disabled ? (
                                <UserRoundCheck aria-hidden="true" className="size-4" />
                              ) : (
                                <UserRoundX aria-hidden="true" className="size-4" />
                              )}
                            </RowAction>
                            <RowAction
                              label="Send password reset"
                              tone="warning"
                              disabled={pending}
                              onSelect={() => {
                                setSecurityTarget(record)
                                setConfirmSecurity("password")
                              }}
                            >
                              <KeyRound aria-hidden="true" className="size-4" />
                            </RowAction>
                            <RowAction
                              label={
                                record.mfa_enrolled_at ? "Reset MFA" : "No authenticator enrolled"
                              }
                              tone="warning"
                              disabled={pending || !record.mfa_enrolled_at}
                              onSelect={() => {
                                setSecurityTarget(record)
                                setConfirmSecurity("mfa")
                              }}
                            >
                              <ShieldOff aria-hidden="true" className="size-4" />
                            </RowAction>
                            <RowAction
                              label="Open"
                              tone="neutral"
                              onSelect={() => select(record.id)}
                            >
                              <ArrowRight aria-hidden="true" className="size-4" />
                            </RowAction>
                          </span>
                        </TableCell>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </TableBody>
            </DataTable>
          )}
        </div>

        <div
          role="tabpanel"
          id="users-panel-invites"
          aria-labelledby="view-tab-invites"
          hidden={view !== "invites"}
          className="mt-6"
        >
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <FilterPill
              active={inviteStatus === "all"}
              layoutId="invite-status"
              reduceMotion={reduceMotion}
              onClick={() => setInviteStatus("all")}
              count={invites.length}
            >
              All
            </FilterPill>
            {INVITE_STATUSES.map((status) => (
              <FilterPill
                key={status}
                active={inviteStatus === status}
                layoutId="invite-status"
                reduceMotion={reduceMotion}
                onClick={() => setInviteStatus(status)}
                count={inviteCounts[status]}
              >
                {INVITE_STATUS_LABELS[status]}
              </FilterPill>
            ))}
          </div>

          {visibleInvites.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              tone="info"
              title={invites.length === 0 ? "No invites yet" : "No invites match"}
              description={
                invites.length === 0
                  ? "Invite a colleague and they will receive a link to set a password."
                  : "Try another status, name or email."
              }
              action={
                invites.length === 0 ? (
                  <Button
                    type="button"
                    data-new-record=""
                    aria-keyshortcuts="Shift+N"
                    onClick={() => setInviteOpen(true)}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    New invite
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setQuery("")
                      setInviteStatus("all")
                    }}
                  >
                    <X aria-hidden="true" className="size-4" />
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[280px]">Invitee</TableHead>
                  <TableHead className="w-[120px]">Role</TableHead>
                  <TableHead className="w-[130px]">Status</TableHead>
                  <TableHead className="w-[150px]">Invited</TableHead>
                  <TableHead className="w-[150px]">Expires</TableHead>
                  <TableHead className="w-[180px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence initial={false} mode="popLayout">
                  {visibleInvites.map((invite) => (
                    <motion.tr
                      key={invite.id}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{
                        duration: reduceMotion ? 0.12 : 0.2,
                        ease: reduceMotion ? "easeOut" : [0.16, 1, 0.3, 1],
                      }}
                      className="border-b border-border/70 transition-colors hover:bg-muted/40"
                    >
                      <TableCell>
                        <span className="block truncate text-[15px] font-medium">
                          {invite.name}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {invite.email}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Chip
                          className={
                            invite.role === "Admin"
                              ? "border-primary/20 bg-primary/10 text-primary"
                              : "border-border bg-muted text-muted-foreground"
                          }
                        >
                          {invite.role}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <Chip tone={INVITE_STATUS_TONES[invite.status]} dot>
                          {INVITE_STATUS_LABELS[invite.status]}
                        </Chip>
                      </TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {formatDate(invite.created_at)}
                      </TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {formatDate(invite.expires_at)}
                      </TableCell>
                      <TableCell>
                        {invite.status === "pending" ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={pending}
                              onClick={() => setConfirmInvite({ action: "resend", invite })}
                            >
                              <Send aria-hidden="true" className="size-4" />
                              Resend
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={pending}
                              onClick={() => setConfirmInvite({ action: "revoke", invite })}
                            >
                              <UserRoundX aria-hidden="true" className="size-4" />
                              Revoke
                            </Button>
                          </div>
                        ) : null}
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </DataTable>
          )}
        </div>
      </motion.div>

      <Sheet
        open={Boolean(active)}
        onOpenChange={(next) => {
          if (!next && !pending) setActiveId(null)
        }}
      >
        <SheetContent className="overflow-hidden data-[side=right]:sm:max-w-[560px]">
          {active ? (
            <>
              <DetailHeader
                media={<PersonAvatar name={active.name} size="lg" />}
                title={active.name}
                subtitle={active.email}
                chips={
                  <>
                    <Chip tone={active.disabled_at ? "danger" : "success"} dot>
                      {active.disabled_at ? "Disabled" : "Active"}
                    </Chip>
                    <Chip tone={active.role === "Admin" ? "info" : "neutral"}>{active.role}</Chip>
                    <Chip tone={active.mfa_enrolled_at ? "success" : "warning"} dot>
                      {active.mfa_enrolled_at ? "MFA on" : "MFA off"}
                    </Chip>
                  </>
                }
              />

              <div className="min-h-0 flex-1 overflow-y-auto">
                <DetailSection>
                  {active.id === sessionId ? (
                    <p className="text-sm text-pretty text-muted-foreground">
                      You cannot change your own role or access. Ask another Admin to make changes
                      to your account.
                    </p>
                  ) : (
                    <FieldGroupForm
                      groups={USER_FIELDS}
                      values={values}
                      baselineValues={saved[active.id]}
                      embedded
                      idPrefix={`staff-${active.id}`}
                      onChange={(next) =>
                        setDrafts((current) => ({ ...current, [active.id]: next }))
                      }
                    />
                  )}
                </DetailSection>

                <DetailSection
                  title="Security"
                  description="Both actions are written to the audit log. A password reset emails a recovery link; an MFA reset makes the member enrol again."
                >
                  <DetailRows>
                    <DetailRow label="Authenticator">
                      {active.mfa_enrolled_at
                        ? `Enrolled ${formatDate(active.mfa_enrolled_at)}`
                        : "Not enrolled"}
                    </DetailRow>
                    <DetailRow label="Last seen">
                      {formatDate(active.last_seen_at, "Never")}
                    </DetailRow>
                    <DetailRow label="Signed in">
                      {formatDate(active.last_sign_in_at, "Never")}
                    </DetailRow>
                    <DetailRow label="Added">{formatDate(active.created_at)}</DetailRow>
                  </DetailRows>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      onClick={() => {
                        setSecurityTarget(null)
                        setConfirmSecurity("password")
                      }}
                    >
                      <KeyRound aria-hidden="true" className="size-4" />
                      Send password reset
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending || !active.mfa_enrolled_at}
                      title={active.mfa_enrolled_at ? undefined : "No authenticator enrolled"}
                      onClick={() => {
                        setSecurityTarget(null)
                        setConfirmSecurity("mfa")
                      }}
                    >
                      <ShieldOff aria-hidden="true" className="size-4" />
                      Reset MFA
                    </Button>
                  </div>
                </DetailSection>
              </div>

              {active.id === sessionId ? null : (
                <SheetFooter>
                  <div className="flex items-center justify-end gap-2">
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
                </SheetFooter>
              )}
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog open={inviteOpen} onOpenChange={(next) => !pending && setInviteOpen(next)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Invite a colleague</DialogTitle>
            <DialogDescription>
              They receive a link to set a password. The invitation expires after seven days.
            </DialogDescription>
          </DialogHeader>
          <FieldGroupForm
            groups={INVITE_FIELDS}
            values={inviteDraft}
            idPrefix="invite"
            onChange={setInviteDraft}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setInviteOpen(false)}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button
              type="button"
              disabled={pending || !canInvite}
              onClick={() => void sendInvite()}
            >
              <UserPlus aria-hidden="true" className="size-4" />
              {pending ? "Sending…" : "Send invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmSecurity !== null}
        onOpenChange={(next) => {
          if (!next) {
            setConfirmSecurity(null)
            setSecurityTarget(null)
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmSecurity === "password"
                ? "Send a password reset?"
                : "Reset the authenticator?"}
            </DialogTitle>
            <DialogDescription>
              {confirmSecurity === "password"
                ? `A recovery link goes to ${securityUser?.email ?? "this staff member"}. They choose the new password themselves.`
                : `${securityUser?.name ?? "This staff member"} loses their current authenticator and enrols a new one at next sign-in.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmSecurity(null)}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmSecurity === "password" ? "default" : "destructive"}
              disabled={pending}
              onClick={runSecurity}
            >
              {confirmSecurity === "password" ? (
                <Mail aria-hidden="true" className="size-4" />
              ) : (
                <ShieldOff aria-hidden="true" className="size-4" />
              )}
              {pending ? "Working…" : confirmSecurity === "password" ? "Send reset" : "Reset MFA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmInvite !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmInvite(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmInvite?.action === "resend"
                ? "Resend the invitation?"
                : "Revoke the invitation?"}
            </DialogTitle>
            <DialogDescription>
              {confirmInvite?.action === "resend"
                ? `A fresh link goes to ${confirmInvite?.invite.email}. An expired invitation is replaced.`
                : `${confirmInvite?.invite.email ?? "This person"} can no longer use the link.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmInvite(null)}
            >
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmInvite?.action === "revoke" ? "destructive" : "default"}
              disabled={pending}
              onClick={runInvite}
            >
              {confirmInvite?.action === "resend" ? (
                <Send aria-hidden="true" className="size-4" />
              ) : (
                <UserRoundX aria-hidden="true" className="size-4" />
              )}
              {pending ? "Working…" : confirmInvite?.action === "resend" ? "Resend" : "Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
