"use client"

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { FieldFrame } from "@/features/content/field-frame"
import { asFormValueArray, asFormValues, asString } from "@/lib/forms"
import type {
  FieldDefinition,
  RecordListField as RecordListFieldDefinition,
} from "@/lib/types/fields"
import type { FormValue, FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

type RenderField = (
  field: FieldDefinition,
  value: FormValue | undefined,
  onChange: (value: FormValue) => void,
  idPrefix: string,
) => ReactNode

function emptyRow(fields: readonly FieldDefinition[]): FormValues {
  const row: FormValues = {}

  for (const field of fields) {
    switch (field.control) {
      case "switch":
        row[field.name] = field.defaultValue ?? false
        break
      case "select":
        row[field.name] = field.defaultValue ?? field.options[0]?.value ?? ""
        break
      case "toggle":
        row[field.name] = field.defaultValue ?? field.off.value
        break
      case "number":
        row[field.name] = field.min ?? 0
        break
      case "string-list":
      case "working-hours":
      case "section-items":
      case "record-list":
      case "media-list":
      case "block-list":
      case "read-only-list":
        row[field.name] = []
        break
      case "media":
      case "record-picker":
        row[field.name] = ""
        break
      case "action-link":
        row[field.name] = null
        break
      case "note":
        break
      case "fixed-text":
        row[field.name] = field.value
        break
      case "fixed-link":
        row[field.name] = field.href
        break
      default:
        row[field.name] = field.defaultValue ?? ""
    }
  }

  return row
}

export function RecordListField({
  field,
  value,
  onChange,
  id,
  renderField,
}: {
  field: RecordListFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
  renderField: RenderField
}) {
  const rows = asFormValueArray(value).map((row) => asFormValues(row))

  // One stable key per row: index keys lose input state on remove and reorder.
  const [keys, setKeys] = useState<string[]>(() => rows.map(() => crypto.randomUUID()))

  const minItems = field.minItems ?? field.exactItems
  const maxItems = field.maxItems ?? field.exactItems
  const outside =
    (typeof minItems === "number" && rows.length < minItems) ||
    (typeof maxItems === "number" && rows.length > maxItems)

  function updateRow(index: number, name: string, next: FormValue) {
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [name]: next } : row)))
  }

  function removeRow(index: number) {
    setKeys((current) => current.filter((_, rowIndex) => rowIndex !== index))
    onChange(rows.filter((_, rowIndex) => rowIndex !== index))
  }

  function addRow() {
    setKeys((current) => [...current, crypto.randomUUID()])
    onChange([...rows, emptyRow(field.fields)])
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= rows.length) return

    const next = [...rows]
    const [entry] = next.splice(index, 1)
    next.splice(target, 0, entry)
    setKeys((current) => {
      const moved = [...current]
      const [key] = moved.splice(index, 1)
      moved.splice(target, 0, key)
      return moved
    })
    onChange(next)
  }

  return (
    <FieldFrame
      id={id}
      label={field.label}
      help={field.help}
      required={field.required}
      requiredAtPublish={field.requiredAtPublish}
    >
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={field.help ? `${id}-help` : undefined}
        className="flex flex-col gap-3"
      >
        <div className="overflow-hidden rounded-lg border">
          {rows.map((row, index) => {
            const firstText = field.fields.find((entry) => entry.control === "text")
            const title = firstText ? asString(row[firstText.name]) : ""

            return (
              <div key={keys[index] ?? index} className="border-b last:border-b-0">
                <div className="flex flex-wrap items-center gap-3 bg-muted/30 px-4 py-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background text-sm font-medium tabular-nums ring-1 ring-border">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {title || `${field.itemLabel} ${index + 1}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {field.reorderable ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Move ${field.itemLabel.toLowerCase()} ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() => moveRow(index, -1)}
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Move ${field.itemLabel.toLowerCase()} ${index + 1} down`}
                          disabled={index === rows.length - 1}
                          onClick={() => moveRow(index, 1)}
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                      </>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${field.itemLabel.toLowerCase()} ${index + 1}`}
                      onClick={() => removeRow(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-5 p-4 sm:p-5">
                  {field.fields.map((nestedField) => (
                    <div key={nestedField.name}>
                      {renderField(
                        nestedField,
                        row[nestedField.name],
                        (next) => updateRow(index, nestedField.name, next),
                        `${id}-${index}`,
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          {rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No {field.itemLabel.toLowerCase()} yet.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={typeof maxItems === "number" && rows.length >= maxItems}
            onClick={addRow}
          >
            <Plus className="size-4" />
            Add {field.itemLabel.toLowerCase()}
          </Button>
          <span
            className={cn(
              "text-sm tabular-nums",
              outside ? "text-warning" : "text-muted-foreground",
            )}
          >
            {rows.length}
            {typeof maxItems === "number" ? ` of ${maxItems}` : ""}
            {field.exactItems
              ? ` · exactly ${field.exactItems}`
              : field.warningOnly && typeof minItems === "number" && typeof maxItems === "number"
                ? ` · ${minItems}–${maxItems} recommended`
                : ""}
          </span>
        </div>
      </div>
    </FieldFrame>
  )
}
