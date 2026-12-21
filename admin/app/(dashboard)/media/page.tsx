import type { Metadata } from "next"
import { MediaScreen } from "@/features/content/media-screen"
import { listMediaPage } from "@/lib/api/media"

export const metadata: Metadata = { title: "Media" }
export const instant = false

export default async function Page() {
  const page = await listMediaPage()

  return <MediaScreen initialRecords={page.items} initialCursor={page.nextCursor} />
}
