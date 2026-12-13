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
