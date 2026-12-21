"use client"

import { serviceFieldGroups } from "@/config/service-fields"
import { CollectionScreen, type CollectionViewConfig } from "@/features/content/collection-screen"
import type { LoadedCollection } from "@/lib/api/content"
import { asString } from "@/lib/forms"
import type { FieldOption } from "@/lib/types/fields"
import type { FormValues } from "@/lib/types/forms"

import { listCategories } from "./group-services"

function text(values: FormValues | undefined, field: string): string {
  return asString(values?.[field])
}

/** The editor route for one service: the shared form and actions, no record rail. */
export function ServiceEditor({
  categories,
  services,
}: {
  categories: LoadedCollection
  services: LoadedCollection
}) {
  const options: FieldOption[] = listCategories(categories).map((entry) => ({
    value: entry.id,
    label: entry.label,
  }))
  const label = (id: string) => options.find((option) => option.value === id)?.label ?? ""

  const views: CollectionViewConfig[] = [
    {
      id: "services",
      collection: "services",
      path: "/services",
      label: "Services",
      singular: "service",
      records: services.records,
      values: services.values,
      title: (values) => text(values, "title"),
      searchText: (values) => `${text(values, "title")} ${text(values, "short_description")}`,
      description: (id, snapshot) => {
        const category = label(asString(snapshot.values.services?.[id]?.category_id))
        return category ? `In the ${category} category` : "No category yet"
      },
      groups: () => serviceFieldGroups(options),
      filter: { field: "category_id", options: () => options },
      meta: (id, snapshot) =>
        label(asString(snapshot.values.services?.[id]?.category_id)) || "No category",
    },
  ]

  return <CollectionScreen label="Service" views={views} showList={false} />
}
