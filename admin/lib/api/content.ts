import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { SECTION_DEFINITIONS } from "@/config/section-fields"
import type { ContentRecord, ContentState } from "@/lib/content-state"
import { contentState } from "@/lib/content-state"
import { asFormValues, isFormValues } from "@/lib/forms"
import { formatUpdated } from "@/lib/time"
import { SECTION_KEYS, type SectionKey } from "@/lib/types/content"
import type { FormValue, FormValues } from "@/lib/types/forms"
import { ApiError } from "./errors"
import { assertCollection, assertId } from "./id"
import { authedRequest, listAllPages } from "./server"
import type {
  Collection,
  ContentItemDetail,
  ContentItemSummary,
  ContentVersion,
  ContentVersionSummary,
} from "./types"

const CONTENT_PATH = "/admin/content"

/** The collection base path, with the collection validated before interpolation. */
function contentBase(collection: Collection): string {
  assertCollection(collection)

  return `${CONTENT_PATH}/${collection}`
}

/** A collection record path, with the collection and the id validated first. */
function contentPath(collection: Collection, id: string): string {
  assertId(id)

  return `${contentBase(collection)}/${id}`
}

export type LoadedCollection = {
  records: ContentRecord[]
  values: Record<string, FormValues>
}

export function toRecord(item: ContentItemDetail): ContentRecord {
  return {
    id: item.id,
    slug: item.slug ?? "",
    revision: item.draft?.version_number ?? item.published?.version_number ?? 0,
    draft_state: item.draft_state,
    draft_version_id: item.draft_version_id ?? null,
    published_version_id: item.published_version_id ?? null,
    kind: item.kind ?? null,
    approval: item.approval ?? null,
    updatedBy: item.updated_by?.name ?? "Unknown",
    updatedAt: formatUpdated(item.updated_at),
  }
}

export async function listContent(collection: Collection): Promise<ContentItemSummary[]> {
  return listAllPages<ContentItemSummary>(contentBase(collection))
}

export async function readContent(collection: Collection, id: string): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(contentPath(collection, id))
}

/** The editable payload, preferring the draft and falling back to published. */
export function contentValues(detail: ContentItemDetail): FormValues {
  return (detail.draft?.data ?? detail.published?.data ?? {}) as FormValues
}

/** The cache tag for a collection's reads; a write updates it for read-your-writes. */
export function contentTag(collection: Collection): string {
  return `content:${collection}`
}

/**
 * Read a collection and hydrate every record's editable payload.
 *
 * The list endpoint returns summaries only, so each record needs one detail
 * read. Collections are small (tens of records); revisit if one grows large.
 */
export async function loadCollection(collection: Collection): Promise<LoadedCollection> {
  // Private cache: keyed to the session cookie, and reused by the client router
  // for the stale window so revisiting the screen skips the server round trip.
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(contentTag(collection))

  const summaries = await listContent(collection)
  const details = await Promise.all(summaries.map((item) => readContent(collection, item.id)))

  return {
    records: details.map(toRecord),
    values: Object.fromEntries(details.map((detail) => [detail.id, contentValues(detail)])),
  }
}

export type LoadedSingleton = {
  record: ContentRecord
  values: FormValues
}

/** Read a singleton collection such as `site-settings` (one fixed record). */
export async function loadSingleton(collection: Collection): Promise<LoadedSingleton> {
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(contentTag(collection))

  const items = await listContent(collection)
  const first = items[0]

  if (!first) {
    throw new ApiError({
      status: 404,
      code: "not_found",
      message: "That record has not been seeded yet.",
    })
  }

  const detail = await readContent(collection, first.id)

  return { record: toRecord(detail), values: contentValues(detail) }
}

export type SectionMeta = {
  status: ContentState
  revision: number
  updatedBy: string
  updatedAt: string
}

export type LoadedSection = {
  record: ContentRecord
  values: FormValues
  meta: SectionMeta
}

/**
 * Read the ten fixed landing-page sections keyed by the admin's section key.
 *
 * The wire identifies a section by its `section_key` (`proof_figures`), while
 * the editor uses a shorter route key (`proof`); the field registry holds the
 * mapping in `type`.
 */
export async function loadSections(): Promise<Record<SectionKey, LoadedSection>> {
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(contentTag("page-sections"))

  const summaries = await listContent("page-sections")
  const details = await Promise.all(summaries.map((item) => readContent("page-sections", item.id)))
  const byType = new Map<string, LoadedSection>()

  for (const detail of details) {
    const record = toRecord(detail)
    const payload = asFormValues(contentValues(detail).payload)
    const type = typeof payload.section_key === "string" ? payload.section_key : ""

    byType.set(type, {
      record,
      values: payload,
      meta: {
        status: contentState(record),
        revision: detail.draft?.version_number ?? detail.published?.version_number ?? 0,
        updatedBy: record.updatedBy,
        updatedAt: record.updatedAt,
      },
    })
  }

  const sections = {} as Record<SectionKey, LoadedSection>

  for (const key of SECTION_KEYS) {
    const section = byType.get(SECTION_DEFINITIONS[key].type)
    if (section) sections[key] = section
  }

  return sections
}

export async function saveDraft(
  collection: Collection,
  id: string,
  data: FormValues,
  expectedVersionId: string | null,
): Promise<ContentVersion> {
  return authedRequest<ContentVersion>(`${contentPath(collection, id)}/draft`, {
    method: "PUT",
    body: {
      data: contentPayload(withProjectMediaOrder(collection, data)),
      expected_version_id: expectedVersionId,
    },
  })
}

/** Turn any value into its payload form: unset strings become `null`, recursively. */
function toPayload(value: FormValue): FormValue {
  if (typeof value === "string") return value.trim() === "" ? null : value
  if (Array.isArray(value)) return value.map(toPayload)
  if (isFormValues(value)) return contentPayload(value)

  return value
}

/** The contract stores an unset optional string as `null`; `""` fails `NonEmptyStr`. */
function contentPayload(data: FormValues): FormValues {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toPayload(value)]))
}

/**
 * Project media rows carry only `media_id` and `role` in the field registry. The
 * backend orders media by `sort_order` and requires `(role, sort_order)` unique,
 * so derive it from the row order: adds, edits and reorders then persist.
 */
function withProjectMediaOrder(collection: Collection, data: FormValues): FormValues {
  if (collection !== "projects" || !Array.isArray(data.media)) return data

  return {
    ...data,
    media: data.media.map((row, index) =>
      isFormValues(row) ? { ...row, sort_order: index } : row,
    ),
  }
}

export async function createContent(
  collection: Collection,
  data: FormValues,
  slug?: string,
  kind?: string,
): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(contentBase(collection), {
    method: "POST",
    body: {
      data: contentPayload(withProjectMediaOrder(collection, data)),
      slug: slug ?? null,
      kind: kind ?? null,
    },
  })
}

export async function deleteContent(collection: Collection, id: string): Promise<void> {
  await authedRequest<void>(contentPath(collection, id), { method: "DELETE" })
}

/** Publish the collection order; positions follow the given id order. */
export async function reorderContent(collection: Collection, ids: string[]): Promise<void> {
  await authedRequest<void>(`${contentBase(collection)}/order`, {
    method: "POST",
    body: { items: ids.map((id, position) => ({ id, position })) },
  })
}

export async function publishContent(
  collection: Collection,
  id: string,
): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(`${contentPath(collection, id)}/publish`, {
    method: "POST",
    body: {},
  })
}

export async function submitForReview(
  collection: Collection,
  id: string,
): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(`${contentPath(collection, id)}/submit`, {
    method: "POST",
  })
}

export async function unpublishContent(
  collection: Collection,
  id: string,
): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(`${contentPath(collection, id)}/unpublish`, {
    method: "POST",
  })
}

export async function rollbackContent(
  collection: Collection,
  id: string,
  versionId: string,
): Promise<ContentItemDetail> {
  return authedRequest<ContentItemDetail>(`${contentPath(collection, id)}/rollback`, {
    method: "POST",
    body: { version_id: versionId },
  })
}

export async function approveLegalPage(id: string, versionId: string): Promise<ContentItemDetail> {
  assertId(id)

  return authedRequest<ContentItemDetail>(`/admin/legal-pages/${id}/approve`, {
    method: "POST",
    body: { version_id: versionId },
  })
}

export async function listVersions(
  collection: Collection,
  id: string,
): Promise<ContentVersionSummary[]> {
  return listAllPages<ContentVersionSummary>(`${contentPath(collection, id)}/versions`)
}

export async function readVersion(
  collection: Collection,
  id: string,
  versionId: string,
): Promise<ContentVersion> {
  assertId(versionId)

  return authedRequest<ContentVersion>(`${contentPath(collection, id)}/versions/${versionId}`)
}
