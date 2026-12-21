import { LoadingEditor } from "@/components/shared/page-skeleton"
import { SETTINGS_TABS } from "@/config/settings-fields"

const TABS = SETTINGS_TABS.map((tab) => tab.title)

export default function SettingsLoading() {
  return (
    <LoadingEditor
      title="Site settings"
      description="Company, contact, registration, opening hours, footer and SEO defaults."
      tabs={TABS}
    />
  )
}
