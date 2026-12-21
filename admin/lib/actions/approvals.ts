"use server"

import { createApproval, listApprovals, revokeApproval } from "@/lib/api/approvals"
import type { Approval, ApprovalCreate } from "@/lib/api/types"
import { requireRole, requireSessionUser } from "@/lib/auth/server"
import { APPROVALS_TAG } from "@/lib/cache-tags"
import { invalidateTag, revalidateAfterWrite } from "./revalidate"
import { actionFailure, type ActionResult } from "./result"

export async function loadApprovalsAction(): Promise<ActionResult<Approval[]>> {
  await requireSessionUser()

  try {
    return { ok: true, data: await listApprovals() }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function recordApproval(input: {
  approval: ApprovalCreate
  path: string
}): Promise<ActionResult<Approval>> {
  await requireRole("admin")

  try {
    const approval = await createApproval(input.approval)

    revalidateAfterWrite(input.path)
    invalidateTag(APPROVALS_TAG)

    return { ok: true, data: approval }
  } catch (error) {
    return actionFailure(error)
  }
}

export async function revokeApprovalAction(input: {
  id: string
  path: string
}): Promise<ActionResult<Approval>> {
  await requireRole("admin")

  try {
    const approval = await revokeApproval(input.id)

    revalidateAfterWrite(input.path)
    invalidateTag(APPROVALS_TAG)

    return { ok: true, data: approval }
  } catch (error) {
    return actionFailure(error)
  }
}
