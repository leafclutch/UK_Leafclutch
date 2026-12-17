"use client"

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { usePickerRecords } from "@/components/providers/picker-records-provider"
import { Button } from "@/components/ui/button"
import { contentSourceForKind } from "@/config/content-kinds"
import { FieldFrame } from "@/features/content/field-frame"
import { RecordPickerDialog } from "@/features/content/record-picker-dialog"
import { SourceLink } from "@/features/content/source-link"
import { asFormValueArray, asNumber, asString, isFormValues } from "@/lib/forms"
import type { SectionItemKind } from "@/lib/types/content"
import type { SectionItemsField as SectionItemsFieldDefinition } from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"

type SelectedRef = {
  item_id: string
  item_kind: SectionItemKind
  sort_order: number
}

function readRefs(value: FormValue | undefined, kind: SectionItemKind): SelectedRef[] {
  return asFormValueArray(value).flatMap((entry) => {
    if (!isFormValues(entry)) return []

    const itemId = asString(entry.item_id)
    if (!itemId) return []

    return [{ item_id: itemId, item_kind: kind, sort_order: asNumber(entry.sort_order) }]
  })
}

export function SectionItemsField({
  field,
  value,
  onChange,
  id,
}: {
  field: SectionItemsFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
}) {
  const [open, setOpen] = useState(false)
  const refs = readRefs(value, field.itemKind)
  const pickers = usePickerRecords()
  const records = pickers[field.itemKind]
  const maxItems = field.maxItems ?? records.length
  const selectedIds = new Set(refs.map((ref) => ref.item_id))
  const recordLabel = field.itemKind.replaceAll("_", " ")
  const source = contentSourceForKind(field.itemKind)

  function toggle(recordId: string) {
    if (selectedIds.has(recordId)) {
      onChange(
        refs
          .filter((ref) => ref.item_id !== recordId)
          .map((ref, index) => ({ ...ref, sort_order: index })),
      )
      return
    }

    if (refs.length >= maxItems) return
    onChange([...refs, { item_id: recordId, item_kind: field.itemKind, sort_order: refs.length }])
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= refs.length) return

    const next = [...refs]
    const [entry] = next.splice(index, 1)
    next.splice(target, 0, entry)
    onChange(next.map((ref, refIndex) => ({ ...ref, sort_order: refIndex })))
  }

  return (
    <FieldFrame
      id={id}
      label={field.label}
      help={field.help}
      required={field.required}
      requiredAtPublish={field.requiredAtPublish}
      footerAccessory={<SourceLink href={source.href}>Manage in {source.page}</SourceLink>}
    >
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={field.help ? `${id}-help` : undefined}
        className="flex flex-col gap-3"
      >
        <div className="overflow-hidden rounded-lg border">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
            <span className="text-sm text-muted-foreground tabular-nums">
              {refs.length} of {maxItems} selected
              {typeof field.minItems === "number" && field.minItems > 0
                ? ` · at least ${field.minItems}`
                : ""}
              {field.order === "sort_order" ? " · order follows the records" : ""}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {records.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setOpen(true)}
                >
                  <Plus className="size-4" />
                  {refs.length >= maxItems ? "Review selection" : `Add ${recordLabel}`}
                </Button>
              ) : null}
            </div>
          </div>

          {refs.length > 0 ? (
            <ul>
              {refs.map((ref, index) => {
                const record = records.find((entry) => entry.id === ref.item_id)

                return (
                  <li
                    key={ref.item_id}
                    className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{record?.title ?? ref.item_id}</p>
                      {record ? (
                        <p className="text-sm text-muted-foreground">{record.meta}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      {field.order === "array" ? (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Move ${record?.title ?? recordLabel} up`}
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                          >
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Move ${record?.title ?? recordLabel} down`}
                            disabled={index === refs.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <ArrowDown className="size-4" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${record?.title ?? recordLabel}`}
                        onClick={() => toggle(ref.item_id)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : records.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No {source.plural.toLowerCase()} yet.{" "}
              <Link
                href={source.href}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Create one in {source.page}
              </Link>
              .
            </p>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              Nothing selected yet. Add a {recordLabel} to show it on the page.
            </p>
          )}
        </div>
      </div>

      <RecordPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={`Choose ${recordLabel}s`}
        description={`Pick up to ${maxItems}. Selected ${recordLabel}s appear in this order.`}
        items={records.map((record) => ({
          id: record.id,
          title: record.title,
          meta: record.meta,
          group: record.group,
        }))}
        selectedIds={refs.map((ref) => ref.item_id)}
        onChoose={toggle}
        maxItems={maxItems}
        noun={recordLabel}
        searchPlaceholder={`Search ${recordLabel}s`}
        emptyMessage={`No ${source.plural.toLowerCase()} match that search.`}
      />
    </FieldFrame>
  )
}
