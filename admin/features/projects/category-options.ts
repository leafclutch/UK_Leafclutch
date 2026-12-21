import type { LoadedCollection } from "@/lib/api/content"
import { asString } from "@/lib/forms"
import type { FieldOption } from "@/lib/types/fields"

export function categoryOptions(categories: LoadedCollection): FieldOption[] {
  return categories.records.map((record) => ({
    value: record.id,
    label: asString(categories.values[record.id]?.name) || "Untitled category",
  }))
}

export function categoryLabel(options: readonly FieldOption[], id: string): string {
  return options.find((option) => option.value === id)?.label ?? ""
}
