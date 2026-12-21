import { LoadingEditor } from "@/components/shared/page-skeleton"
import { SECTION_DEFINITIONS } from "@/config/section-fields"
import { SECTION_KEYS } from "@/lib/types/content"

const TABS = SECTION_KEYS.map((key) => SECTION_DEFINITIONS[key].title)
const FIRST = SECTION_DEFINITIONS[SECTION_KEYS[0] ?? "hero"]

export default function SectionsLoading() {
  return <LoadingEditor title={FIRST.title} description={FIRST.description} tabs={TABS} />
}
