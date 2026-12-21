"use client"

import { Check, Image as ImageIcon, Link2, Lock } from "lucide-react"
import { usePickerRecords } from "@/components/providers/picker-records-provider"
import { DatePicker } from "@/components/shared/date-picker"
import { SwitchControl } from "@/components/shared/switch-control"
import { ActionLinkField } from "@/features/content/action-link-field"
import { FieldFrame } from "@/features/content/field-frame"
import { MediaField } from "@/features/content/media-field"
import { RecordListField } from "@/features/content/record-list-field"
import { RecordPickerField } from "@/features/content/record-picker-field"
import { SectionItemsField } from "@/features/content/section-items-field"
import { SourceLink } from "@/features/content/source-link"
import { StringListField } from "@/features/content/string-list-field"
import { WorkingHoursField } from "@/features/content/working-hours-field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { asBoolean, asInputValue, asString, asStringArray } from "@/lib/forms"
import { cn } from "@/lib/utils"
import type { FieldDefinition } from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"

function describedBy(id: string, field: FieldDefinition): string | undefined {
  const ids = [
    field.help ? `${id}-help` : null,
    "maxLength" in field && typeof field.maxLength === "number" ? `${id}-count` : null,
  ].filter((entry): entry is string => entry !== null)

  return ids.length > 0 ? ids.join(" ") : undefined
}

export function FieldRenderer({
  field,
  value,
  onChange,
  idPrefix,
}: {
  field: FieldDefinition
  value: FormValue | undefined
  onChange: (value: FormValue) => void
  idPrefix: string
}) {
  const id = `${idPrefix}-${field.name}`
  const described = describedBy(id, field)
  const pickers = usePickerRecords()

  switch (field.control) {
    case "date": {
      const inputValue = asString(value)

      return (
        <FieldFrame
          id={id}
          label={field.label}
          labelFor={id}
          help={field.help}
          required={field.required}
          requiredAtPublish={field.requiredAtPublish}
          maxLength={field.maxLength}
          length={inputValue.length}
        >
          <DatePicker
            id={id}
            value={inputValue}
            placeholder={field.placeholder}
            required={field.required}
            disabled={field.readOnly}
            aria-describedby={described}
            onChange={onChange}
          />
        </FieldFrame>
      )
    }

    case "text":
    case "email":
    case "url":
    case "number": {
      const inputValue = field.control === "number" ? asInputValue(value) : asString(value)

      return (
        <FieldFrame
          id={id}
          label={field.label}
          labelFor={id}
          help={field.help}
          required={field.required}
          requiredAtPublish={field.requiredAtPublish}
          maxLength={field.control === "number" ? undefined : field.maxLength}
          length={field.control === "number" ? undefined : inputValue.length}
        >
          <Input
            id={id}
            type={field.control}
            value={inputValue}
            placeholder={field.placeholder}
            maxLength={field.control === "number" ? undefined : field.maxLength}
            min={field.control === "number" ? field.min : undefined}
            max={field.control === "number" ? field.max : undefined}
            step={field.control === "number" ? field.step : undefined}
            required={field.required}
            readOnly={field.readOnly}
            aria-describedby={described}
            onChange={(event) => {
              if (field.control === "number") {
                const next = event.target.value
                onChange(next === "" ? "" : Number(next))
                return
              }

              onChange(event.target.value)
            }}
          />
        </FieldFrame>
      )
    }

    case "textarea": {
      const inputValue = asString(value)

      return (
        <FieldFrame
          id={id}
          label={field.label}
          labelFor={id}
          help={field.help}
          required={field.required}
          requiredAtPublish={field.requiredAtPublish}
          maxLength={field.maxLength}
          length={inputValue.length}
        >
          <Textarea
            id={id}
            rows={field.rows ?? 3}
            value={inputValue}
            placeholder={field.placeholder}
            maxLength={field.maxLength}
            required={field.required}
            readOnly={field.readOnly}
            aria-describedby={described}
            onChange={(event) => onChange(event.target.value)}
          />
        </FieldFrame>
      )
    }

    case "fixed-text":
      return (
        <FieldFrame id={id} label={field.label} help={field.help}>
          <p
            role="group"
            aria-labelledby={`${id}-label`}
            className="rounded-full border border-dashed bg-muted/30 px-4 py-2.5 text-[15px] text-muted-foreground"
          >
            {field.value}
          </p>
        </FieldFrame>
      )

    case "fixed-link":
      return (
        <FieldFrame id={id} label={field.label} help={field.help}>
          <div
            role="group"
            aria-labelledby={`${id}-label`}
            className="flex h-11 items-center gap-2 rounded-full border border-dashed bg-muted/30 px-4 text-[15px] text-muted-foreground"
          >
            <Link2 aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{field.href}</span>
            <span className="ml-auto shrink-0 rounded-full bg-background px-2.5 py-1 text-sm">
              Fixed
            </span>
          </div>
        </FieldFrame>
      )

    case "action-link":
      return <ActionLinkField field={field} value={value} onChange={onChange} id={id} />

    case "note":
      return (
        <FieldFrame id={id} label={field.label} help={field.help}>
          <div
            role="group"
            aria-labelledby={`${id}-label`}
            aria-describedby={described}
            className="rounded-lg border border-dashed bg-muted/20 p-4"
          >
            <p className="text-sm text-pretty text-muted-foreground">{field.text}</p>
            {field.link ? (
              <SourceLink href={field.link.href} className="mt-1 -ml-2">
                {field.link.label}
              </SourceLink>
            ) : null}
          </div>
        </FieldFrame>
      )

    case "switch": {
      const stored = asBoolean(value, field.defaultValue ?? false)
      // A `disabled`-style flag is stored the other way round so the switch moves
      // right for the healthy state.
      const on = field.invert ? !stored : stored

      return (
        <FieldFrame id={id} label={field.label} labelFor={id} help={field.help}>
          <SwitchControl
            id={id}
            wide
            checked={on}
            describedBy={described}
            disabled={field.readOnly}
            label={on ? (field.onLabel ?? "On") : (field.offLabel ?? "Off")}
            onChange={(next) => onChange(field.invert ? !next : next)}
          />
        </FieldFrame>
      )
    }

    case "toggle": {
      const current = asString(value, field.defaultValue ?? field.off.value)
      const checked = current === field.on.value

      return (
        <FieldFrame id={id} label={field.label} labelFor={id} help={field.help}>
          <span className="flex items-center justify-between text-sm text-muted-foreground">
            The file will be{" "}
            {checked ? "visible on the public site" : "private and hidden from the public site"}.
            <SwitchControl
              id={id}
              checked={checked}
              describedBy={described}
              disabled={field.readOnly}
              label={checked ? field.on.label : field.off.label}
              onChange={(next) => onChange(next ? field.on.value : field.off.value)}
            />
          </span>
        </FieldFrame>
      )
    }

    case "choice": {
      const selected = asString(value, field.defaultValue ?? "")
      const current = field.options.find((option) => option.value === selected)

      return (
        <FieldFrame
          id={id}
          label={field.label}
          help={field.help}
          required={field.required}
          requiredAtPublish={field.requiredAtPublish}
        >
          <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={described}>
            <div className={cn("grid gap-2", field.options.length > 1 && "@sm:grid-cols-2")}>
              {field.options.map((option) => {
                const active = option.value === selected
                const OptionIcon = option.icon

                return (
                  <label
                    key={option.value}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[15px] font-medium transition-colors focus-within:ring-[3px] focus-within:ring-ring/40",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:bg-muted/40",
                    )}
                  >
                    <input
                      type="radio"
                      name={id}
                      value={option.value}
                      checked={active}
                      onChange={() => onChange(option.value)}
                      className="sr-only"
                    />
                    {OptionIcon ? (
                      <OptionIcon
                        aria-hidden="true"
                        className={cn(
                          "size-4.5 shrink-0",
                          active ? undefined : "text-muted-foreground",
                        )}
                      />
                    ) : null}
                    <span className="min-w-0 truncate">{option.label}</span>
                  </label>
                )
              })}
            </div>

            {current?.details?.length ? (
              <div className="mt-3 rounded-lg bg-muted/50 px-4 py-3">
                <p className="text-sm font-medium text-primary">{current.label} can:</p>
                <ul className="mt-2 grid gap-1.5">
                  {current.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-2 text-sm text-muted-foreground"
                    >
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                      <span className="text-pretty">{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </FieldFrame>
      )
    }

    case "select":
      return (
        <FieldFrame
          id={id}
          label={field.label}
          help={field.help}
          required={field.required}
          requiredAtPublish={field.requiredAtPublish}
        >
          <Select
            items={field.options}
            value={asString(value, field.defaultValue ?? "") || null}
            required={field.required}
            onValueChange={(next) => onChange(next ?? "")}
          >
            <SelectTrigger
              aria-labelledby={`${id}-label`}
              aria-describedby={described}
              className="w-full"
            >
              <SelectValue placeholder="Choose an option" />
            </SelectTrigger>
            <SelectContent>
              {field.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldFrame>
      )

    case "string-list":
      return <StringListField field={field} value={value} onChange={onChange} id={id} />

    case "working-hours":
      return <WorkingHoursField field={field} value={value} onChange={onChange} id={id} />

    case "section-items":
      return <SectionItemsField field={field} value={value} onChange={onChange} id={id} />

    case "record-list":
      return (
        <RecordListField
          field={field}
          value={value}
          onChange={onChange}
          id={id}
          renderField={(nestedField, nestedValue, nestedOnChange, prefix) => (
            <FieldRenderer
              field={nestedField}
              value={nestedValue}
              onChange={nestedOnChange}
              idPrefix={prefix}
            />
          )}
        />
      )

    case "media":
      return <MediaField field={field} value={value} onChange={onChange} id={id} />

    case "record-picker":
      return <RecordPickerField field={field} value={value} onChange={onChange} id={id} />

    case "read-only-list": {
      const items =
        field.source === "published_service_titles"
          ? pickers.service.map((record) => record.title)
          : asStringArray(value)

      return (
        <FieldFrame id={id} label={field.label} help={field.help}>
          <div
            role="group"
            aria-labelledby={`${id}-label`}
            aria-describedby={described}
            className="flex flex-wrap gap-2 rounded-lg border border-dashed bg-muted/20 p-3"
          >
            {items.length > 0 ? (
              items.map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-background px-3 py-1 text-sm text-muted-foreground ring-1 ring-border"
                >
                  {item}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">Nothing to show yet.</span>
            )}
          </div>
        </FieldFrame>
      )
    }

    case "media-list":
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
            aria-describedby={described}
            className="flex flex-col items-start gap-3 rounded-lg border border-dashed bg-muted/20 p-4 text-muted-foreground"
          >
            <div className="flex items-center gap-3">
              <ImageIcon aria-hidden="true" className="size-5 shrink-0" />
              <p className="text-sm text-pretty">
                Image lists are edited on the Media screen. This field shows the current selection
                once the API is connected.
              </p>
            </div>
          </div>
        </FieldFrame>
      )

    case "block-list":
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
            aria-describedby={described}
            className="flex items-center gap-3 rounded-lg border border-dashed bg-muted/20 p-4 text-muted-foreground"
          >
            <Lock aria-hidden="true" className="size-5 shrink-0" />
            <p className="text-sm text-pretty">
              Block editing arrives with the legal pages screen.
            </p>
          </div>
        </FieldFrame>
      )
  }
}
