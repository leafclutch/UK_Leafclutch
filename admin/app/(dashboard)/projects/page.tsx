import type { Metadata } from "next"

import { ProjectsScreen } from "@/features/projects/projects-screen"
import { loadCollection } from "@/lib/api/content"

export const metadata: Metadata = { title: "Projects" }
export const instant = false

export default async function Page() {
  const [categories, projects] = await Promise.all([
    loadCollection("service-categories"),
    loadCollection("projects"),
  ])

  return <ProjectsScreen categories={categories} projects={projects} />
}
