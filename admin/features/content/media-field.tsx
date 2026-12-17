"use client"

import { Image as ImageIcon, ImagePlus, RefreshCw, X } from "lucide-react"
import { useState } from "react"
import { usePickerRecords } from "@/components/providers/picker-records-provider"
import { Button } from "@/components/ui/button"
import { FieldFrame } from "@/features/content/field-frame"
import { RecordPickerDialog } from "@/features/content/record-picker-dialog"
import { SourceLink } from "@/features/content/source-link"
import { asString } from "@/lib/forms"
import type { MediaField as MediaFieldDefinition } from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"

export function MediaField({
  field,
  value,
  onChange,
  id,
}: {
  field: MediaFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
}) {
  const [open, setOpen] = useState(false)
  const pickers = usePickerRecords()
  const selectedId = asString(value)
  const selected = selectedId ? pickers.media.find((media) => media.id === selectedId) : undefined

  return (
    <FieldFrame
      id={id}
      label={field.label}
      help={field.help}
      required={field.required}
      requiredAtPublish={field.requiredAtPublish}
      footerAccessory={<SourceLink href="/media">Manage media</SourceLink>}
    >
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={field.help ? `${id}-help` : undefined}
        className="flex flex-col gap-3"
      >
        <div className="overflow-hidden rounded-lg border">
          {selected ? (
            <div className="flex flex-wrap items-center gap-4 p-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <ImageIcon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{selected.title}</p>
                <p className="text-sm text-muted-foreground">{selected.meta}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setOpen(true)}
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  Change
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${selected.title}`}
                  onClick={() => onChange("")}
                >
                  <X className="size-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <ImageIcon className="size-5" />
                </span>
                <div>
                  <p className="text-[15px] font-medium">No image selected</p>
                  <p className="text-sm text-muted-foreground">
                    Choose a file from the media library.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setOpen(true)}
                >
                  <ImagePlus aria-hidden="true" className="size-4" />
                  Choose image
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <RecordPickerDialog
        open={open}
        onOpenChange={setOpen}
        mode="single"
        title="Choose media"
        description="Files are uploaded and removed on the Media screen."
        items={pickers.media}
        selectedIds={selectedId ? [selectedId] : []}
        onChoose={(mediaId) => onChange(mediaId)}
        noun="file"
        searchPlaceholder="Search media"
        emptyMessage="No files match that search."
      />
    </FieldFrame>
  )
}
