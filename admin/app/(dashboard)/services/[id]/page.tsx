import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ServiceEditor } from "@/features/services/service-editor"
import { contentValues, loadCollection, readContent, toRecord } from "@/lib/api/content"
import { isApiError } from "@/lib/api/errors"

export const metadata: Metadata = { title: "Edit service" }
export const instant = false

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [categories, detail] = await Promise.all([
    loadCollection("service-categories"),
    // Only a missing record is a 404. Anything else (403, 5xx, offline) must
    // reach the error boundary, not read as "this page does not exist".
    readContent("services", id).catch((error: unknown) => {
      if (isApiError(error) && error.status === 404) return null
      throw error
    }),
  ])

  if (!detail) notFound()

  return (
    <ServiceEditor
      categories={categories}
      services={{ records: [toRecord(detail)], values: { [id]: contentValues(detail) } }}
    />
  )
}
