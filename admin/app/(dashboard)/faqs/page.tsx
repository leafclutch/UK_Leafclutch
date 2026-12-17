import type { Metadata } from "next"

import { FaqsScreen } from "@/features/faqs/faqs-screen"
import { loadCollection } from "@/lib/api/content"

export const metadata: Metadata = { title: "FAQs" }
export const instant = false

export default async function Page() {
  const faqs = await loadCollection("faqs")

  return <FaqsScreen faqs={faqs} />
}
