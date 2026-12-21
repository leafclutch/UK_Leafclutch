"use client"

import { SwitchControl } from "@/components/shared/switch-control"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FieldFrame } from "@/features/content/field-frame"
import { asBoolean, asFormValueArray, asFormValues, asString } from "@/lib/forms"
import type { WorkingHoursField as WorkingHoursFieldDefinition } from "@/lib/types/fields"
import type { FormValue, FormValues } from "@/lib/types/forms"
import { timeOptions } from "@/lib/time"

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const

function TimeSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: string
  disabled: boolean
  onChange: (next: string) => void
}) {
  const options = timeOptions(value)

  return (
    <Select
      items={options}
      value={value || null}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) onChange(next)
      }}
    >
      <SelectTrigger aria-label={label} className="w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function rowsFrom(value: FormValue | undefined): FormValues[] {
  const existing = asFormValueArray(value).map(asFormValues)

  return DAYS.map((day) => {
    const row = existing.find((entry) => asString(entry.day) === day)

    return (
      row ?? {
        day,
        closed: day === "Saturday" || day === "Sunday",
        opens: "09:00",
        closes: "17:30",
      }
    )
  })
}

/** Seven fixed rows, so the API always receives one working hour per day. */
export function WorkingHoursField({
  field,
  value,
  onChange,
  id,
}: {
  field: WorkingHoursFieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  id: string
}) {
  const rows = rowsFrom(value)

  function update(day: string, patch: FormValues) {
    onChange(rows.map((row) => (asString(row.day) === day ? { ...row, ...patch } : row)))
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
        className="overflow-hidden rounded-lg border"
      >
        {rows.map((row) => {
          const day = asString(row.day)
          const closed = asBoolean(row.closed)

          return (
            <div
              key={day}
              className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0"
            >
              <span className="w-24 shrink-0 text-[15px] font-medium">{day}</span>
              <SwitchControl
                id={`${id}-${day.toLowerCase()}`}
                checked={!closed}
                label={closed ? "Closed" : "Open"}
                ariaLabel={`${day} opening hours`}
                onChange={(open) => update(day, { closed: !open })}
              />
              <div className="flex items-center gap-2">
                <TimeSelect
                  label={`${day} opens`}
                  value={asString(row.opens)}
                  disabled={closed}
                  onChange={(next) => update(day, { opens: next })}
                />
                <span aria-hidden="true" className="text-sm text-muted-foreground">
                  to
                </span>
                <TimeSelect
                  label={`${day} closes`}
                  value={asString(row.closes)}
                  disabled={closed}
                  onChange={(next) => update(day, { closes: next })}
                />
              </div>
            </div>
          )
        })}
      </div>
    </FieldFrame>
  )
}
