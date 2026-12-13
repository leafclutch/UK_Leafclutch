"use client"

import { CalendarIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { enGB } from "react-day-picker/locale"
import type { DateRange } from "react-day-picker"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatDate, parseDay, toDayValue } from "@/lib/time"
import { cn } from "@/lib/utils"

function toRange(from: string, to: string): DateRange | undefined {
  const start = parseDay(from)
  const end = parseDay(to)
  if (!start && !end) return undefined

  return { from: start, to: end }
}

/** A date range field that stores the same `yyyy-mm-dd` strings a date input did. */
export function DateRangePicker({
  value,
  onChange,
  placeholder = "Any received date",
  className,
  title,
  "aria-label": ariaLabel,
}: {
  value: { from: string; to: string }
  onChange: (value: { from: string; to: string }) => void
  placeholder?: string
  className?: string
  title?: string
  "aria-label"?: string
}) {
  const [open, setOpen] = useState(false)
  const [range, setRange] = useState<DateRange | undefined>(() => toRange(value.from, value.to))
  const hasRange = Boolean(value.from || value.to)

  const display =
    value.from && value.to
      ? `${formatDate(value.from)} – ${formatDate(value.to)}`
      : value.from
        ? `From ${formatDate(value.from)}`
        : value.to
          ? `Until ${formatDate(value.to)}`
          : placeholder

  function handleOpen(next: boolean) {
    if (next) setRange(toRange(value.from, value.to))
    setOpen(next)
  }

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            title={title}
            aria-label={ariaLabel}
            className={cn("w-full justify-start gap-2 px-4 font-normal", className)}
          />
        }
      >
        <CalendarIcon aria-hidden="true" className="size-4 opacity-70" />
        <span className={cn("truncate", !hasRange && "text-muted-foreground")}>{display}</span>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="range"
          captionLayout="dropdown"
          locale={enGB}
          numberOfMonths={2}
          defaultMonth={range?.from}
          selected={range}
          onSelect={(next) => {
            setRange(next)
            if (next?.from && next.to) {
              onChange({ from: toDayValue(next.from), to: toDayValue(next.to) })
              setOpen(false)
            }
          }}
        />

        {hasRange ? (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                onChange({ from: "", to: "" })
                setRange(undefined)
                setOpen(false)
              }}
            >
              <XIcon aria-hidden="true" className="size-4" />
              Clear dates
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
