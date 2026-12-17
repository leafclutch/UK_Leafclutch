"use client"

import { projectFieldGroups } from "@/config/project-fields"
import { CollectionScreen, type CollectionViewConfig } from "@/features/content/collection-screen"
import type { LoadedCollection } from "@/lib/api/content"
import { asString } from "@/lib/forms"
import { categoryLabel, categoryOptions } from "./category-options"

/** The editor route for one project: same form and actions, no record rail. */
export function ProjectEditor({
  categories,
  projects,
}: {
  categories: LoadedCollection
  projects: LoadedCollection
}) {
  const options = categoryOptions(categories)

  const views: CollectionViewConfig[] = [
    {
      id: "projects",
      collection: "projects",
      path: "/projects",
      label: "Projects",
      singular: "project",
      requiresApproval: true,
      records: projects.records,
      values: projects.values,
      title: (values) => asString(values.title),
      searchText: (values) => `${asString(values.title)} ${asString(values.client_need)}`,
      description: (id, snapshot) => {
        const category = categoryLabel(
          options,
          asString(snapshot.values.projects?.[id]?.service_category_id),
        )
        return category ? `In the ${category} category` : "No service category"
      },
      groups: () => projectFieldGroups(options),
      meta: (id, snapshot) => {
        const technologies = snapshot.values.projects?.[id]?.technologies
        const count = Array.isArray(technologies) ? technologies.length : 0
        return `${count} ${count === 1 ? "technology" : "technologies"}`
      },
    },
  ]

  return <CollectionScreen label="Project" views={views} showList={false} />
}
