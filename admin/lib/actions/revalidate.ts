import "server-only"

import { revalidatePath, updateTag } from "next/cache"

/**
 * Refresh a route's cache after a committed write.
 *
 * The write has already succeeded, so a cache failure must not be reported as a
 * failed save: the user would retry with the now-stale version id and, for
 * content, create a duplicate draft. The next read repopulates the cache.
 */
export function revalidateAfterWrite(path: string): void {
  try {
    revalidatePath(path)
  } catch {
    // Best effort; the write stands.
  }
}

/** Invalidate a tagged loader after a committed write. Best effort, same reason. */
export function invalidateTag(tag: string): void {
  try {
    updateTag(tag)
  } catch {
    // Best effort; the write stands.
  }
}
