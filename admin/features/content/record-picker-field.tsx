"use client"

import { ChevronDown } from "lucide-react"
import { useState } from "react"
import { usePickerRecords } from "@/components/providers/picker-records-provider"
import { Button } from "@/components/ui/button"
import { contentSourceForKind } from "@/config/content-kinds"
import { FieldFrame } from "@/features/content/field-frame"
import { RecordPickerDialog } from "@/features/content/record-picker-dialog"
import { SourceLink } from "@/features/content/source-link"
import { asString } from "@/lib/forms"
import type { ContentKind } from "@/lib/types/content"
import type { RecordPickerField as RecordPickerFieldDefinition } from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"
import type { PickerRecords } from "@/lib/types/pickers"
import { cn } from "@/lib/utils"

function recordsForKind(kind: ContentKind, pickers: PickerRecords) {
  switch (kind) {
    case "service":
    case "project":
    case "proof_figure":
    case "testimonial":
      return pickers[kind]
    default:
      return []
  }
}

export function RecordPickerField({
  field,
  value,
  onChange,
  id,
}: {
  field: RecordPickerFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
}) {
  const [open, setOpen] = useState(false)
  const pickers = usePickerRecords()
  const records = recordsForKind(field.itemKind, pickers)
  const selectedId = asString(value)
  const selected = records.find((record) => record.id === selectedId)
  const source = contentSourceForKind(field.itemKind)

  return (
    <FieldFrame
      id={id}
      label={field.label}
      labelFor={id}
      help={field.help}
      required={field.required}
      requiredAtPublish={field.requiredAtPublish}
      footerAccessory={<SourceLink href={source.href}>Manage in {source.page}</SourceLink>}
    >
      <div className="flex flex-col items-start gap-1">
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          disabled={records.length === 0}
          className="w-full justify-between px-4 font-normal"
          onClick={() => setOpen(true)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected?.title ?? (records.length === 0 ? "No records yet" : "Choose a record")}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </Button>
      </div>

      <RecordPickerDialog
        open={open}
        onOpenChange={setOpen}
        mode="single"
        title={`Choose a ${source.plural.replace(/s$/, "").toLowerCase()}`}
        description={`Records are created and removed on the ${source.page} screen.`}
        items={records.map((record) => ({
          id: record.id,
          title: record.title,
          meta: record.meta,
          group: record.group,
        }))}
        selectedIds={selectedId ? [selectedId] : []}
        onChoose={onChange}
        noun={source.plural.replace(/s$/, "").toLowerCase()}
        searchPlaceholder={`Search ${source.plural.toLowerCase()}`}
        emptyMessage={`No ${source.plural.toLowerCase()} match that search.`}
      />
    </FieldFrame>
  )
}
