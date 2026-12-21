import "server-only"

import { ApiError } from "./errors"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Reject a non-UUID id before it reaches a URL. `fetch` normalises `..`
 * segments, so an id interpolated from a request could otherwise retarget the
 * call at another admin endpoint.
 */
export function assertId(id: string, message = "That record could not be found."): void {
  if (!UUID_PATTERN.test(id)) {
    throw new ApiError({ status: 400, code: "invalid_id", message })
  }
}

/**
 * The collections the backend serves. Mirrors the generated `Collection` union;
 * kept as a runtime list because the union is compile-time only.
 */
const COLLECTIONS = new Set([
  "page-sections",
  "services",
  "service-categories",
  "projects",
  "proof-items",
  "faqs",
  "legal-pages",
  "products",
  "site-settings",
])

/**
 * Reject an unknown collection before it is interpolated into a URL. Server
 * actions take client-supplied arguments, so `collection: Collection` is a
 * compile-time claim; `fetch` normalises `..`, so an unvalidated value could
 * retarget the request at another admin endpoint.
 */
export function assertCollection(collection: string): void {
  if (!COLLECTIONS.has(collection)) {
    throw new ApiError({
      status: 400,
      code: "invalid_collection",
      message: "Unknown collection.",
    })
  }
}
