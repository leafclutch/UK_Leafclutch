import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { asFormValues, asString } from "@/lib/forms"
import { APPROVALS_TAG } from "@/lib/cache-tags"
import { trim } from "@/lib/text"
import type { FormValues } from "@/lib/types/forms"
import { contentTag, contentValues, listContent, readContent } from "./content"
import { assertId } from "./id"
import { authedRequest, listAllPages } from "./server"
import type { Approval, ApprovalCreate } from "./types"

const APPROVALS_PATH = "/admin/approvals"

/** A record whose draft version can carry a client approval. */
export type ApprovalTarget = {
  id: string
  collection: "projects" | "proof-items"
  title: string
  /** The draft version an approval attaches to. */
  versionId: string
  /** Draft and published versions, for labelling older approval rows. */
  versionIds: string[]
  meta: string
}

const TARGET_COLLECTIONS = ["projects", "proof-items"] as const

export async function listApprovals(
  status?: "active" | "expired" | "revoked",
): Promise<Approval[]> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(APPROVALS_TAG)

  return listAllPages<Approval>(APPROVALS_PATH, status ? { status } : {})
}

export async function createApproval(body: ApprovalCreate): Promise<Approval> {
  return authedRequest<Approval>(APPROVALS_PATH, { method: "POST", body })
}

export async function revokeApproval(id: string): Promise<Approval> {
  assertId(id, "That approval could not be found.")

  return authedRequest<Approval>(`${APPROVALS_PATH}/${id}/revoke`, {
    method: "POST",
    body: {},
  })
}

function titleFor(collection: (typeof TARGET_COLLECTIONS)[number], values: FormValues): string {
  if (collection === "projects") return asString(values.title) || "Untitled project"

  const payload = asFormValues(values.payload)

  switch (asString(payload.kind)) {
    case "figure":
      return asString(payload.label) || "Untitled figure"
    case "testimonial":
      return asString(payload.attribution_name) || "Untitled testimonial"
    case "logo":
      return asString(payload.organisation_name) || "Untitled logo"
    default:
      return "Untitled proof item"
  }
}

/**
 * Projects and proof items with a draft version, for the record picker.
 *
 * The approval list only carries version ids, so the screen resolves titles
 * from these records instead of a second contract field.
 */
export async function loadApprovalTargets(): Promise<ApprovalTarget[]> {
  "use cache: private"
  cacheLife({ stale: 300 })
  cacheTag(APPROVALS_TAG)
  cacheTag(contentTag("projects"))
  cacheTag(contentTag("proof-items"))

  const batches = await Promise.all(
    TARGET_COLLECTIONS.map(async (collection) => {
      const summaries = await listContent(collection)

      const targets = await Promise.all(
        summaries.map(async (summary): Promise<ApprovalTarget | null> => {
          if (!summary.draft_version_id) return null

          const detail = await readContent(collection, summary.id)
          const values = asFormValues(contentValues(detail))

          return {
            id: summary.id,
            collection,
            title: titleFor(collection, values),
            versionId: summary.draft_version_id,
            versionIds: [summary.draft_version_id, summary.published_version_id].filter(
              (id): id is string => Boolean(id),
            ),
            meta: trim(
              collection === "projects"
                ? asString(values.client_need)
                : asString(asFormValues(values.payload).context) ||
                    asString(asFormValues(values.payload).quote) ||
                    asString(asFormValues(values.payload).website_url),
              60,
            ),
          }
        }),
      )

      return targets
    }),
  )

  return batches.flat().filter((target): target is ApprovalTarget => target !== null)
}
