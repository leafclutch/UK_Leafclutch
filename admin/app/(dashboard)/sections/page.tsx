import type { Metadata } from "next"

import { SectionsEditor } from "@/features/content/sections-editor"
import { loadSections } from "@/lib/api/content"

export const metadata: Metadata = { title: "Page sections" }
export const instant = false

export default async function Page() {
  const sections = await loadSections()

  return <SectionsEditor sections={sections} />
}
