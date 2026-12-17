"use client"

import { LEGAL_PAGE_GROUPS } from "@/config/legal-fields"
import { CollectionScreen, type CollectionViewConfig } from "@/features/content/collection-screen"
import type { LoadedCollection } from "@/lib/api/content"
import { asString } from "@/lib/forms"

export function LegalScreen({ legal }: { legal: LoadedCollection }) {
  const views: CollectionViewConfig[] = [
    {
      id: "legal",
      collection: "legal-pages",
      path: "/legal",
      label: "Legal pages",
      singular: "legal page",
      requiresLegalApproval: true,
      records: legal.records,
      values: legal.values,
      title: (values) => asString(values.title),
      searchText: (values) => `${asString(values.title)} ${asString(values.body)}`,
      description: () => "A fixed legal page, published after two-person approval.",
      groups: () => LEGAL_PAGE_GROUPS,
    },
  ]

  return <CollectionScreen label="Legal pages" views={views} />
}
