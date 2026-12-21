import type { Metadata } from "next"

import { SettingsScreen } from "@/features/settings/settings-screen"
import { loadSingleton } from "@/lib/api/content"

export const metadata: Metadata = { title: "Site settings" }
export const instant = false

export default async function Page() {
  const settings = await loadSingleton("site-settings")

  return <SettingsScreen settings={settings} />
}
