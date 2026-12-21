import type { Metadata } from "next"

import { EnquiriesScreen } from "@/features/enquiries/enquiries-screen"
import { listEnquiryPage, readEnquiry } from "@/lib/api/enquiries"
import { requireRole } from "@/lib/auth/server"

export const metadata: Metadata = { title: "Enquiries" }
export const instant = false

type EnquiriesPageProps = {
  searchParams: Promise<{ record?: string }>
}

export default async function Page({ searchParams }: EnquiriesPageProps) {
  await requireRole("admin")

  const [{ record }, page] = await Promise.all([searchParams, listEnquiryPage()])
  const items = [...page.items]

  // A deep link can point at a record that is not on the first page; read it so
  // the board can open it. An unknown or malformed id is ignored.
  if (record && !items.some((item) => item.id === record)) {
    const linked = await readEnquiry(record).catch(() => null)
    if (linked) items.unshift(linked)
  }

  return (
    <EnquiriesScreen
      initialRecords={items}
      initialCursor={page.nextCursor}
      initialRecordId={record ?? null}
    />
  )
}
