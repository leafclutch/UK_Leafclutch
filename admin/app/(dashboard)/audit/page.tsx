import type { Metadata } from "next"
import { AuditScreen } from "@/features/auth/audit-screen"
import { listAuditPage } from "@/lib/api/audit"
import { requireRole } from "@/lib/auth/server"

export const metadata: Metadata = { title: "Audit log" }
export const instant = false

export default async function Page() {
  await requireRole("admin")

  const page = await listAuditPage()

  return <AuditScreen initialEntries={page.items} initialCursor={page.nextCursor} />
}
