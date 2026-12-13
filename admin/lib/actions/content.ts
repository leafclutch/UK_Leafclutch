"use server"

import { revalidatePath, updateTag } from "next/cache"

import {
  approveLegalPage,
  contentTag,
  createContent,
  contentValues,
  deleteContent,
  listVersions,
  publishContent,
  readContent,
  readVersion,
  reorderContent,
  rollbackContent,
  saveDraft,
  submitForReview,
  toRecord,
  unpublishContent,
} from "@/lib/api/content"
import type { Collection, ContentVersion, ContentVersionSummary } from "@/lib/api/types"
import type { ContentRecord } from "@/lib/content-state"
import { requireRole, requireSessionUser } from "@/lib/auth/server"
import { formatUpdated } from "@/lib/time"
import type { FormValues } from "@/lib/types/forms"
import { actionFailure, type ActionResult } from "./result"

export type SavedRecord = {
  record: ContentRecord
  values: FormValues
}

function failure(error: unknown): ActionResult<never> {
  return actionFailure(error)
}

/** Revalidate the write's route and the collection's read for read-your-writes. */
function revalidateContent(collection: Collection, path: string) {
  try {
    revalidatePath(path)
    updateTag(contentTag(collection))
  } catch {
    // A cache failure must not fail the write; the next read repopulates it.
  }
}

/** Best-effort record for a committed draft whose read-back failed. */
function recordFromVersion(record: ContentRecord, version: ContentVersion): ContentRecord {
  return {
    ...record,
    revision: version.version_number,
    draft_version_id: version.id,
    updatedBy: version.created_by?.name ?? record.updatedBy,
    updatedAt: formatUpdated(version.created_at),
  }
}

export async function saveContentDraft(input: {
  collection: Collection
  id: string
  data: FormValues
  expectedVersionId: string | null
  path: string
  /** The record as the editor last saw it; the fallback if the read-back fails. */
  record: ContentRecord
}): Promise<ActionResult<ContentRecord>> {
  await requireSessionUser()

  let version: ContentVersion
  try {
    version = await saveDraft(input.collection, input.id, input.data, input.expectedVersionId)
  } catch (error) {
    return failure(error)
  }

  revalidateContent(input.collection, input.path)

  // The draft is committed. A read-back failure must not be reported as a failed
  // save, or the retry uses the stale version id and duplicates the draft.
  try {
    return { ok: true, data: toRecord(await readContent(input.collection, input.id)) }
  } catch {
    return { ok: true, data: recordFromVersion(input.record, version) }
  }
}

export async function createContentRecord(input: {
  collection: Collection
  data: FormValues
  slug?: string
  kind?: string
  path: string
}): Promise<ActionResult<SavedRecord>> {
  await requireSessionUser()

  try {
    const detail = await createContent(input.collection, input.data, input.slug, input.kind)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: { record: toRecord(detail), values: contentValues(detail) } }
  } catch (error) {
    return failure(error)
  }
}

export async function deleteContentRecord(input: {
  collection: Collection
  id: string
  path: string
}): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin")

  try {
    await deleteContent(input.collection, input.id)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: { id: input.id } }
  } catch (error) {
    return failure(error)
  }
}

export async function reorderContentRecords(input: {
  collection: Collection
  ids: string[]
  path: string
}): Promise<ActionResult<{ ids: string[] }>> {
  await requireRole("admin")

  try {
    await reorderContent(input.collection, input.ids)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: { ids: input.ids } }
  } catch (error) {
    return failure(error)
  }
}

export async function publishContentRecord(input: {
  collection: Collection
  id: string
  path: string
}): Promise<ActionResult<ContentRecord>> {
  await requireRole("admin")

  try {
    const detail = await publishContent(input.collection, input.id)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: toRecord(detail) }
  } catch (error) {
    return failure(error)
  }
}

export async function submitContentRecord(input: {
  collection: Collection
  id: string
  path: string
}): Promise<ActionResult<ContentRecord>> {
  await requireSessionUser()

  try {
    const detail = await submitForReview(input.collection, input.id)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: toRecord(detail) }
  } catch (error) {
    return failure(error)
  }
}

export async function unpublishContentRecord(input: {
  collection: Collection
  id: string
  path: string
}): Promise<ActionResult<SavedRecord>> {
  await requireRole("admin")

  try {
    const detail = await unpublishContent(input.collection, input.id)

    revalidateContent(input.collection, input.path)

    return { ok: true, data: { record: toRecord(detail), values: contentValues(detail) } }
  } catch (error) {
    return failure(error)
  }
}

export async function approveLegalPageRecord(input: {
  id: string
  versionId: string
  path: string
}): Promise<ActionResult<SavedRecord>> {
  await requireRole("admin")

  try {
    const detail = await approveLegalPage(input.id, input.versionId)

    revalidateContent("legal-pages", input.path)

    return { ok: true, data: { record: toRecord(detail), values: contentValues(detail) } }
  } catch (error) {
    return failure(error)
  }
}

export async function loadContentVersions(input: {
  collection: Collection
  id: string
}): Promise<ActionResult<ContentVersionSummary[]>> {
  await requireSessionUser()

  try {
    return { ok: true, data: await listVersions(input.collection, input.id) }
  } catch (error) {
    return failure(error)
  }
}

export async function loadContentVersion(input: {
  collection: Collection
  id: string
  versionId: string
}): Promise<ActionResult<ContentVersion>> {
  await requireSessionUser()

  try {
    return {
      ok: true,
      data: await readVersion(input.collection, input.id, input.versionId),
    }
  } catch (error) {
    return failure(error)
  }
}

export async function rollbackContentRecord(input: {
  collection: Collection
  id: string
  versionId: string
  path: string
}): Promise<ActionResult<SavedRecord>> {
  await requireRole("admin")

  try {
    let detail = await rollbackContent(input.collection, input.id, input.versionId)

    // The backend republishes the chosen version live but leaves the newer draft
    // in place, and the editor reads the draft first — so without this the screen
    // would keep showing the newer content. Copy the restored version onto the
    // draft so what was restored is what the screen shows.
    if (detail.published && detail.draft?.id !== detail.published.id) {
      try {
        const version = await saveDraft(
          input.collection,
          input.id,
          detail.published.data as FormValues,
          detail.draft_version_id ?? null,
        )

        try {
          detail = await readContent(input.collection, input.id)
        } catch {
          // The draft is committed; a failed read-back must not fail the restore.
          detail = { ...detail, draft_version_id: version.id, draft: version }
        }
      } catch {
        // The rollback itself is live; a failed draft copy is not fatal.
      }
    }

    revalidateContent(input.collection, input.path)

    return { ok: true, data: { record: toRecord(detail), values: contentValues(detail) } }
  } catch (error) {
    return failure(error)
  }
}
