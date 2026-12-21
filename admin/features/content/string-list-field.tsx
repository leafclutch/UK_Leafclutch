"use client"

import { Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FieldFrame } from "@/features/content/field-frame"
import { asStringArray } from "@/lib/forms"
import type { StringListField as StringListFieldDefinition } from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"

export function StringListField({
  field,
  value,
  onChange,
  id,
}: {
  field: StringListFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
}) {
  const items = asStringArray(value)
  const minItems = field.minItems ?? 0
  const itemLabel = field.itemLabel ?? "Item"

  function updateItem(index: number, next: string) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? next : item)))
  }

  function removeItem(index: number) {
    onChange(items.filter((_, itemIndex) => itemIndex !== index))
  }

  function addItem() {
    onChange([...items, ""])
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
        {items.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              value={item}
              maxLength={field.itemMaxLength}
              placeholder={`${itemLabel} ${index + 1}`}
              aria-label={`${itemLabel} ${index + 1}`}
              onChange={(event) => updateItem(index, event.target.value)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
              disabled={items.length <= minItems}
              onClick={() => removeItem(index)}
            >
              <X className="size-4" />
            </Button>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={typeof field.maxItems === "number" && items.length >= field.maxItems}
            onClick={addItem}
          >
            <Plus className="size-4" />
            {field.addLabel ?? `Add ${itemLabel.toLowerCase()}`}
          </Button>
          {typeof field.maxItems === "number" ? (
            <span className="text-sm text-muted-foreground tabular-nums">
              {items.length} of {field.maxItems}
            </span>
          ) : null}
        </div>
      </div>
    </FieldFrame>
  )
}
