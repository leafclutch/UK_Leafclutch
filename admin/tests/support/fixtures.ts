import type { LoadedCollection } from "@/lib/api/content"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

/** A minimal content record; override the fields a test cares about. */
export function contentRecord(overrides: Partial<ContentRecord> = {}): ContentRecord {
  return {
    id: "r1",
    slug: "record",
    revision: 1,
    draft_state: "draft",
    draft_version_id: "v1",
    published_version_id: null,
    updatedBy: "Sandesh Thapa",
    updatedAt: "3 Dec, 09:30",
    ...overrides,
  }
}

/** A `LoadedCollection` from records and an optional id → values map. */
export function loadedCollection(
  records: ContentRecord[],
  values: Record<string, FormValues> = {},
): LoadedCollection {
  return { records, values }
}
