import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { ENQUIRIES_TAG } from "@/lib/cache-tags"
import {
  authedRequest,
  authedRequestText,
  fetchPage,
  listAllPages,
  type CursorPage,
} from "./server"
import { assertId } from "./id"
import type { EnquiryDetail, EnquiryNote, EnquiryPatch, EnquiryStatus } from "./types"

const ENQUIRIES_PATH = "/admin/enquiries"

/** An enquiry path, with the id validated before interpolation. */
function enquiryPath(id: string): string {
  assertId(id, "That enquiry could not be found.")

  return `${ENQUIRIES_PATH}/${id}`
}

export type EnquiryListFilters = {
  status?: EnquiryStatus
  q?: string
  from?: string
  to?: string
}

/**
 * One page of enquiries, with the notes each card needs.
 *
 * The list omits notes, so a page of 20 costs 20 detail reads. That is still
 * bounded, unlike the whole inbox.
 */
export async function listEnquiryPage(
  filters: EnquiryListFilters = {},
  cursor: string | null = null,
): Promise<CursorPage<EnquiryDetail>> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 60 })
  cacheTag(ENQUIRIES_TAG)

  const params: Record<string, string | undefined> = {
    status: filters.status,
    q: filters.q,
    from: filters.from,
    to: filters.to,
  }
  const page = await fetchPage<{ id: string }>(ENQUIRIES_PATH, params, cursor)
  const items = await Promise.all(page.items.map((item) => readEnquiry(item.id)))

  return { items, nextCursor: page.nextCursor }
}

/**
 * Load every enquiry with its notes.
 *
 * The list omits notes, so each row takes one detail read. Enquiries are
 * retention-limited (24 months) and the inbox is small; revisit if that
 * changes.
 */
export async function listEnquiries(): Promise<EnquiryDetail[]> {
  const items = await listAllPages<{ id: string }>(ENQUIRIES_PATH)

  return Promise.all(items.map((item) => readEnquiry(item.id)))
}

export async function readEnquiry(id: string): Promise<EnquiryDetail> {
  return authedRequest<EnquiryDetail>(enquiryPath(id))
}

export async function patchEnquiry(id: string, patch: EnquiryPatch): Promise<EnquiryDetail> {
  return authedRequest<EnquiryDetail>(enquiryPath(id), { method: "PATCH", body: patch })
}

export async function deleteEnquiry(id: string): Promise<void> {
  await authedRequest<void>(enquiryPath(id), { method: "DELETE" })
}

export async function addEnquiryNote(id: string, body: string): Promise<EnquiryNote> {
  return authedRequest<EnquiryNote>(`${enquiryPath(id)}/notes`, {
    method: "POST",
    body: { body },
  })
}

export type EnquiryExportQuery = {
  status?: EnquiryStatus
  q?: string
  from?: string
  to?: string
}

/** Download the same rows the inbox shows, as an RFC 4180 CSV. */
export async function exportEnquiries(
  query: EnquiryExportQuery = {},
): Promise<{ text: string; filename: string }> {
  const params = new URLSearchParams()

  if (query.status) params.set("status", query.status)
  if (query.q) params.set("q", query.q)
  if (query.from) params.set("from", query.from)
  if (query.to) params.set("to", query.to)

  const suffix = params.size > 0 ? `?${params.toString()}` : ""
  const { text, disposition } = await authedRequestText(`${ENQUIRIES_PATH}/export${suffix}`)
  const raw = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? "enquiries.csv"
  // Strip any character that could break out of the header, including CR/LF.
  const filename = raw.replace(/[^\w.-]/g, "_")

  return { text, filename }
}
