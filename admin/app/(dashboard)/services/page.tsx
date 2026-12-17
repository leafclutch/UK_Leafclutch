import type { Metadata } from "next"

import { ServicesScreen } from "@/features/services/services-screen"
import { loadCollection } from "@/lib/api/content"

export const metadata: Metadata = { title: "Services" }
export const instant = false

export default async function Page() {
  const [categories, services] = await Promise.all([
    loadCollection("service-categories"),
    loadCollection("services"),
  ])

  return <ServicesScreen categories={categories} services={services} />
}
