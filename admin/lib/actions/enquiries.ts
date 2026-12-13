"use server"

import { addEnquiryNote, deleteEnquiry, listEnquiryPage, patchEnquiry } from "@/lib/api/enquiries"
import type { CursorPage } from "@/lib/api/server"
import type { EnquiryDetail, EnquiryNote, EnquiryPatch } from "@/lib/api/types"
import { requireRole } from "@/lib/auth/server"
import { ENQUIRIES_TAG } from "@/lib/cache-tags"
import { invalidateTag, revalidateAfterWrite } from "./revalidate"
import { actionFailure, type ActionResult } from "./result"

export async function saveEnquiry(input: {
  id: string
  patch: EnquiryPatch
  path: string
}): Promise<ActionResult<EnquiryDetail>> {
  await requireRole("admin")

  try {
    const enquiry = await patchEnquiry(input.id, input.patch)

    revalidateAfterWrite(input.path)
    invalidateTag(ENQUIRIES_TAG)

    return { ok: true, data: enquiry }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function removeEnquiry(input: {
  id: string
  path: string
}): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin")

  try {
    await deleteEnquiry(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(ENQUIRIES_TAG)

    return { ok: true, data: { id: input.id } }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function loadEnquiryPage(input: {
  q?: string
  from?: string
  to?: string
  cursor: string | null
}): Promise<ActionResult<CursorPage<EnquiryDetail>>> {
  await requireRole("admin")

  try {
    const page = await listEnquiryPage({ q: input.q, from: input.from, to: input.to }, input.cursor)

    return { ok: true, data: page }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function addEnquiryNoteAction(input: {
  id: string
  body: string
  path: string
}): Promise<ActionResult<EnquiryNote>> {
  await requireRole("admin")

  try {
    const note = await addEnquiryNote(input.id, input.body)

    revalidateAfterWrite(input.path)
    invalidateTag(ENQUIRIES_TAG)

    return { ok: true, data: note }
  } catch (error) {
    return actionFailure(error)
  }
}
