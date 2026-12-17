"use server"

import {
  createInvite,
  patchUser,
  readUser,
  resetUserMfa,
  resetUserPassword,
  resendInvite,
  revokeInvite,
} from "@/lib/api/users"
import type { AdminUser, Invite, InviteCreate, UserPatch } from "@/lib/api/types"
import { requireRole } from "@/lib/auth/server"
import { USERS_TAG } from "@/lib/cache-tags"
import { invalidateTag, revalidateAfterWrite } from "./revalidate"
import { actionFailure, type ActionResult } from "./result"

export async function saveUser(input: {
  id: string
  patch: UserPatch
  path: string
}): Promise<ActionResult<AdminUser>> {
  await requireRole("admin")

  try {
    const user = await patchUser(input.id, input.patch)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: user }
  } catch (error) {
    return actionFailure(error)
  }
}

/** Fresh profile for the detail sheet: last seen, MFA state and disabled state change. */
export async function loadUser(input: { id: string }): Promise<ActionResult<AdminUser>> {
  await requireRole("admin")

  try {
    return { ok: true, data: await readUser(input.id) }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function inviteUser(input: {
  invite: InviteCreate
  path: string
}): Promise<ActionResult<Invite>> {
  await requireRole("admin")

  try {
    const invite = await createInvite(input.invite)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: invite }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function resetUserPasswordAction(input: {
  id: string
  path: string
}): Promise<ActionResult<null>> {
  await requireRole("admin")

  try {
    await resetUserPassword(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: null }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function resetUserMfaAction(input: {
  id: string
  path: string
}): Promise<ActionResult<null>> {
  await requireRole("admin")

  try {
    await resetUserMfa(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: null }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function revokeInviteAction(input: {
  id: string
  path: string
}): Promise<ActionResult<null>> {
  await requireRole("admin")

  try {
    await revokeInvite(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: null }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function resendInviteAction(input: {
  id: string
  path: string
}): Promise<ActionResult<null>> {
  await requireRole("admin")

  try {
    await resendInvite(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(USERS_TAG)

    return { ok: true, data: null }
  } catch (error) {
    return actionFailure(error)
  }
}
