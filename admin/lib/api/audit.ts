import "server-only"

import { cacheLife } from "next/cache"

import { fetchPage, listAllPages, type CursorPage } from "./server"
import type { AuditEntry } from "./types"

const AUDIT_PATH = "/admin/audit"

export type AuditQuery = {
  from?: string
  to?: string
  actor_id?: string
  entity_type?: string
  entity_id?: string
}

function auditParams(query: AuditQuery): Record<string, string | undefined> {
  return {
    from: query.from,
    to: query.to,
    actor_id: query.actor_id,
    entity_type: query.entity_type,
    entity_id: query.entity_id,
  }
}

/** One page of the audit log; the dashboard still needs the whole window. */
export async function listAuditPage(
  query: AuditQuery = {},
  cursor: string | null = null,
): Promise<CursorPage<AuditEntry>> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 60 })

  return fetchPage<AuditEntry>(AUDIT_PATH, auditParams(query), cursor)
}

export async function listAudit(query: AuditQuery = {}): Promise<AuditEntry[]> {
  const params: Record<string, string> = {}

  if (query.from) params.from = query.from
  if (query.to) params.to = query.to
  if (query.actor_id) params.actor_id = query.actor_id
  if (query.entity_type) params.entity_type = query.entity_type
  if (query.entity_id) params.entity_id = query.entity_id

  return listAllPages<AuditEntry>(AUDIT_PATH, params)
}
