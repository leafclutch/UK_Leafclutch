"use client"

import { CalendarIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { enGB } from "react-day-picker/locale"
import type { Matcher } from "react-day-picker"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatDate, parseDay, toDayValue } from "@/lib/time"
import { cn } from "@/lib/utils"

/** A date field that stores the same `yyyy-mm-dd` string a native date input did. */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Pick a date",
  min,
  max,
  disabled = false,
  required = false,
  className,
  title,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  min?: string
  max?: string
  disabled?: boolean
  required?: boolean
  className?: string
  title?: string
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = parseDay(value)
  const minDate = parseDay(min)
  const maxDate = parseDay(max)
  const disabledDays: Matcher[] = []

  if (minDate) disabledDays.push({ before: minDate })
  if (maxDate) disabledDays.push({ after: maxDate })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            id={id}
            disabled={disabled}
            title={title}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            className={cn("w-full justify-start gap-2 px-4 font-normal", className)}
          />
        }
      >
        <CalendarIcon aria-hidden="true" className="size-4 opacity-70" />
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected ? formatDate(value) : placeholder}
        </span>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          locale={enGB}
          selected={selected}
          defaultMonth={selected}
          disabled={disabledDays.length > 0 ? disabledDays : undefined}
          startMonth={minDate}
          endMonth={maxDate}
          onSelect={(next) => {
            if (!next) return

            onChange(toDayValue(next))
            setOpen(false)
          }}
        />

        {selected && !required ? (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                onChange("")
                setOpen(false)
              }}
            >
              <XIcon aria-hidden="true" className="size-4" />
              Clear date
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
