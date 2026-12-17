import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { USERS_TAG } from "@/lib/cache-tags"
import { assertId } from "./id"
import { authedRequest, listAllPages } from "./server"
import type {
  AdminInvite,
  AdminInviteWithStatus,
  AdminUser,
  Invite,
  InviteCreate,
  InviteStatus,
  UserPatch,
} from "./types"

const USERS_PATH = "/admin/users"

/** A staff path, with the id validated before interpolation. */
function userPath(id: string): string {
  assertId(id, "That staff member could not be found.")

  return `${USERS_PATH}/${id}`
}

/** An invitation path, with the id validated before interpolation. */
function invitePath(id: string): string {
  assertId(id, "That invitation could not be found.")

  return `${USERS_PATH}/invites/${id}`
}

export async function listUsers(): Promise<AdminUser[]> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(USERS_TAG)

  return listAllPages<AdminUser>(USERS_PATH)
}

export async function readUser(id: string): Promise<AdminUser> {
  return authedRequest<AdminUser>(userPath(id))
}

const INVITE_STATUSES: readonly InviteStatus[] = ["pending", "accepted", "expired", "revoked"]

export async function listInvites(): Promise<AdminInviteWithStatus[]> {
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(USERS_TAG)

  // The response has no status field, so list each derived status and tag its
  // rows. Invites are few; four bounded reads are cheaper than a contract change.
  const groups = await Promise.all(
    INVITE_STATUSES.map(async (status) => {
      const items = await listAllPages<AdminInvite>(`${USERS_PATH}/invites`, { status })
      return items.map((invite): AdminInviteWithStatus => ({ ...invite, status }))
    }),
  )

  return groups.flat()
}

export async function createInvite(body: InviteCreate): Promise<Invite> {
  return authedRequest<Invite>(`${USERS_PATH}/invites`, { method: "POST", body })
}

export async function patchUser(id: string, body: UserPatch): Promise<AdminUser> {
  return authedRequest<AdminUser>(userPath(id), { method: "PATCH", body })
}

export async function resetUserPassword(id: string): Promise<void> {
  await authedRequest<void>(`${userPath(id)}/password-reset`, { method: "POST" })
}

export async function resetUserMfa(id: string): Promise<void> {
  await authedRequest<void>(`${userPath(id)}/mfa/reset`, { method: "POST" })
}

export async function revokeInvite(id: string): Promise<void> {
  await authedRequest<void>(invitePath(id), { method: "DELETE" })
}

export async function resendInvite(id: string): Promise<void> {
  await authedRequest<void>(`${invitePath(id)}/resend`, { method: "POST" })
}
