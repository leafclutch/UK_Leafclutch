import type { Metadata } from "next"
import { connection } from "next/server"

import { ApprovalsScreen } from "@/features/approvals/approvals-screen"
import { listApprovals, loadApprovalTargets } from "@/lib/api/approvals"
import { listMedia } from "@/lib/api/media"

export const metadata: Metadata = { title: "Client approvals" }
export const instant = false

type ApprovalsPageProps = {
  searchParams: Promise<{ record?: string }>
}

export default async function Page({ searchParams }: ApprovalsPageProps) {
  // The session read uses the clock; force a request-time render.
  await connection()

  const [{ record }, approvals, targets, media] = await Promise.all([
    searchParams,
    listApprovals(),
    loadApprovalTargets(),
    listMedia(),
  ])

  return (
    <ApprovalsScreen
      approvals={approvals}
      targets={targets}
      evidence={media.filter((entry) => entry.visibility === "private" && !entry.deleted_at)}
      initialRecordId={record}
    />
  )
}
