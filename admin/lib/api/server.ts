import "server-only"

import { readSupabaseAccessToken } from "@/lib/auth/server"
import { ApiError } from "./errors"
import { apiRequest, apiRequestText, type ApiRequestOptions } from "./http"

/**
 * Call the FastAPI contract with the signed-in staff member's token.
 *
 * Only server code may use this: the browser never receives the Supabase
 * access token. A missing token is treated as an ended session.
 */
export async function authedRequest<T>(
  path: string,
  options: Omit<ApiRequestOptions, "token"> = {},
): Promise<T> {
  const token = await requireToken()

  return apiRequest<T>(path, { ...options, token })
}

/** Same transport as `authedRequest`, for text responses such as CSV. */
export async function authedRequestText(
  path: string,
  options: Omit<ApiRequestOptions, "token"> = {},
): Promise<{ text: string; contentType: string | null; disposition: string | null }> {
  const token = await requireToken()

  return apiRequestText(path, { ...options, token })
}

type Page<T> = { items: T[]; next_cursor: string | null }

const PAGE_LIMIT = 100

/** Rows per cursor page on screens that page at the UI. */
export const PAGE_SIZE = 20

export type CursorPage<T> = { items: T[]; nextCursor: string | null }

/**
 * Read one cursor page for a screen that loads more on demand.
 *
 * Screens that need the whole set for filters or counts still use
 * `listAllPages`; this is the bounded alternative for growing lists.
 */
export async function fetchPage<T>(
  path: string,
  params: Record<string, string | undefined> = {},
  cursor: string | null = null,
  limit = PAGE_SIZE,
): Promise<CursorPage<T>> {
  const query = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value)
  }

  query.set("limit", String(limit))
  if (cursor) query.set("cursor", cursor)

  const page = await authedRequest<Page<T>>(`${path}?${query.toString()}`)

  return { items: page.items, nextCursor: page.next_cursor }
}

/** Walk every cursor page of a list endpoint and return the combined items. */
export async function listAllPages<T>(
  path: string,
  params: Record<string, string> = {},
): Promise<T[]> {
  const items: T[] = []
  let cursor: string | null = null

  do {
    const query = new URLSearchParams({ ...params, limit: String(PAGE_LIMIT) })
    if (cursor) query.set("cursor", cursor)

    const page = await authedRequest<Page<T>>(`${path}?${query.toString()}`)
    items.push(...page.items)
    cursor = page.next_cursor
  } while (cursor)

  return items
}

async function requireToken(): Promise<string> {
  const token = await readSupabaseAccessToken()

  if (!token) {
    throw new ApiError({
      status: 401,
      code: "invalid_token",
      message: "Sign in again to continue.",
    })
  }

  return token
}
