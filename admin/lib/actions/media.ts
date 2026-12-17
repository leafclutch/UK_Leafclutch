"use server"

import { deleteMedia, listMediaPage, patchMedia, readMedia } from "@/lib/api/media"
import type { CursorPage } from "@/lib/api/server"
import type { Media, MediaPatch } from "@/lib/api/types"
import { requireRole, requireSessionUser } from "@/lib/auth/server"
import { MEDIA_TAG } from "@/lib/cache-tags"
import { invalidateTag, revalidateAfterWrite } from "./revalidate"
import { actionFailure, type ActionResult } from "./result"

export async function loadMediaPage(input: {
  q?: string
  visibility?: "public" | "private"
  cursor: string | null
}): Promise<ActionResult<CursorPage<Media>>> {
  await requireSessionUser()

  try {
    const page = await listMediaPage({ q: input.q, visibility: input.visibility }, input.cursor)

    return { ok: true, data: page }
  } catch (error) {
    return actionFailure(error)
  }
}

/** Fresh row for the inspector: uploader and technical metadata can change. */
export async function loadMedia(input: { id: string }): Promise<ActionResult<Media>> {
  await requireSessionUser()

  try {
    return { ok: true, data: await readMedia(input.id) }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function saveMedia(input: {
  id: string
  patch: MediaPatch
  path: string
}): Promise<ActionResult<Media>> {
  await requireSessionUser()

  try {
    const media = await patchMedia(input.id, input.patch)

    revalidateAfterWrite(input.path)
    invalidateTag(MEDIA_TAG)

    return { ok: true, data: media }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function removeMedia(input: {
  id: string
  path: string
}): Promise<ActionResult<null>> {
  await requireRole("admin")

  try {
    await deleteMedia(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(MEDIA_TAG)

    return { ok: true, data: null }
  } catch (error) {
    return actionFailure(error)
  }
}
