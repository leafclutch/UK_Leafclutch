import { LoadingEditor } from "@/components/shared/page-skeleton"
import { SECTION_DEFINITIONS } from "@/config/section-fields"
import { SECTION_KEYS } from "@/lib/types/content"

const TABS = SECTION_KEYS.map((key) => SECTION_DEFINITIONS[key].title)

export default function SectionsLoading() {
  return (
    <LoadingEditor
      title="Page sections"
      description="Edit the landing page section by section."
      tabs={TABS}
    />
  )
}
