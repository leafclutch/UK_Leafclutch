"use server"

import { listAuditPage } from "@/lib/api/audit"
import type { CursorPage } from "@/lib/api/server"
import type { AuditEntry } from "@/lib/api/types"
import { requireRole } from "@/lib/auth/server"
import { actionFailure, type ActionResult } from "./result"

export async function loadAuditPage(input: {
  actorId?: string
  entityType?: string
  entityId?: string
  from?: string
  to?: string
  cursor: string | null
}): Promise<ActionResult<CursorPage<AuditEntry>>> {
  await requireRole("admin")

  try {
    const page = await listAuditPage(
      {
        actor_id: input.actorId,
        entity_type: input.entityType,
        entity_id: input.entityId,
        from: input.from,
        to: input.to,
      },
      input.cursor,
    )

    return { ok: true, data: page }
  } catch (error) {
    return actionFailure(error)
  }
}
