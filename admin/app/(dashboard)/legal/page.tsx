import type { Metadata } from "next"

import { LegalScreen } from "@/features/policies/legal-screen"
import { loadCollection } from "@/lib/api/content"

export const metadata: Metadata = { title: "Legal pages" }
export const instant = false

export default async function Page() {
  const legal = await loadCollection("legal-pages")

  return <LegalScreen legal={legal} />
}
