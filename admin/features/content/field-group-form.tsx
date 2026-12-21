"use client"

import { FieldRenderer } from "@/features/content/field-renderer"
import { getFieldValue, setFieldValue } from "@/lib/forms"
import type { FieldGroup } from "@/lib/types/fields"
import type { FormValue, FormValues } from "@/lib/types/forms"
import { cn } from "@/lib/utils"

function formatValue(value: FormValue | undefined): string {
  if (value === undefined || value === null || value === "") return "empty"
  if (Array.isArray(value)) {
    return value.length === 0 ? "empty" : value.map((entry) => formatValue(entry)).join(", ")
  }
  if (typeof value === "object") return JSON.stringify(value)
  if (typeof value === "boolean") return value ? "Yes" : "No"
  return String(value)
}

function isEmptyValue(value: FormValue | undefined): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  )
}

export function diffFieldState(
  current: FormValue | undefined,
  previous: FormValue | undefined,
): "added" | "removed" | "changed" | null {
  if (JSON.stringify(current ?? null) === JSON.stringify(previous ?? null)) return null
  if (isEmptyValue(current)) return isEmptyValue(previous) ? null : "removed"
  if (isEmptyValue(previous)) return "added"
  return "changed"
}

type FieldVisualState = "added" | "removed" | "changed" | "dirty" | null

function getFieldVisualState({
  current,
  previous,
  baseline,
  isVersionView,
}: {
  current: FormValue | undefined
  previous: FormValue | undefined
  baseline: FormValue | undefined
  isVersionView: boolean
}): FieldVisualState {
  if (isVersionView) return diffFieldState(current, previous)
  if (baseline === undefined) return null
  return JSON.stringify(current ?? null) === JSON.stringify(baseline ?? null) ? null : "dirty"
}

export function FieldGroupForm({
  groups,
  values,
  idPrefix,
  onChange,
  previousValues,
  baselineValues,
  embedded = false,
}: {
  groups: readonly FieldGroup[]
  values: FormValues
  idPrefix: string
  onChange: (values: FormValues) => void
  previousValues?: FormValues
  baselineValues?: FormValues
  embedded?: boolean
}) {
  const isVersionView = Boolean(previousValues)

  return (
    <div
      className={cn(
        "@container",
        embedded
          ? ""
          : "h-full rounded-2xl bg-card shadow-card lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden",
      )}
    >
      <div className={cn(!embedded && "min-h-0 flex-1 overflow-y-auto")}>
        {groups.map((group) => (
          <div
            key={group.title}
            className={cn(
              "border-b last:border-b-0",
              embedded
                ? "py-4 first:pt-0 last:pb-0"
                : "grid gap-6 px-6 py-7 @2xl:grid-cols-[220px_minmax(0,1fr)] @2xl:gap-10 @2xl:px-8",
            )}
          >
            <div className={cn(!embedded && "@2xl:pt-1")}>
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{group.title}</h3>
              {group.description ? (
                <p className="mt-1.5 text-sm text-pretty text-muted-foreground">
                  {group.description}
                </p>
              ) : null}
            </div>

            <div
              className={cn(
                "grid min-w-0 gap-6",
                embedded && "mt-4 gap-5",
                // One field fills the row: a half-width list or switch reads as a mistake.
                embedded && group.fields.length > 1 && "@md:grid-cols-2",
              )}
            >
              {group.fields.map((field) => {
                const current = getFieldValue(values, field.name)
                const previous = isVersionView
                  ? getFieldValue(previousValues!, field.name)
                  : undefined
                const baseline = baselineValues
                  ? getFieldValue(baselineValues, field.name)
                  : undefined

                const visualState = getFieldVisualState({
                  current,
                  previous,
                  baseline,
                  isVersionView,
                })

                return (
                  <div
                    key={field.name}
                    className={cn(
                      // Base: everything transitions, so saving (dirty → clean)
                      // fades out instead of snapping.
                      "relative rounded-lg transition-[background-color,box-shadow,padding] duration-200 ease-out",
                      // Diff tints (version view).
                      (visualState === "added" || visualState === "changed") &&
                        "bg-success/5 p-3 ring-1 ring-success/25",
                      visualState === "removed" &&
                        "bg-destructive/5 p-3 ring-1 ring-destructive/25",
                      // Dirty: soft tint + sliding left rail via ::before.
                      visualState === "dirty" && "bg-warning/[0.06] py-2 pr-3 pl-4",
                      // Rail is always present but scaled to 0 when not dirty,
                      // so it animates in *and* out.
                      "before:pointer-events-none before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:origin-top before:rounded-full before:bg-warning before:transition-[transform,opacity] before:duration-200 before:ease-out",
                      visualState === "dirty"
                        ? "before:scale-y-100 before:opacity-100"
                        : "before:scale-y-0 before:opacity-0",
                    )}
                  >
                    {visualState === "changed" ? (
                      <p className="mb-2 flex items-start gap-2 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-sm text-destructive">
                        <span aria-hidden="true" className="font-mono leading-5 select-none">
                          −
                        </span>
                        <span className="line-through decoration-destructive/50">
                          {formatValue(previous)}
                        </span>
                      </p>
                    ) : null}

                    <FieldRenderer
                      field={field}
                      value={visualState === "removed" ? previous : current}
                      idPrefix={idPrefix}
                      onChange={(next) => onChange(setFieldValue(values, field.name, next))}
                    />

                    {visualState === "dirty" ? (
                      <p className="mt-1.5 animate-in text-sm font-medium tracking-wider text-warning uppercase duration-200 fade-in-0 slide-in-from-top-1">
                        Unsaved
                      </p>
                    ) : null}

                    {visualState === "added" ? (
                      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-success">
                        <span aria-hidden="true" className="font-mono select-none">
                          +
                        </span>
                        Added in this version
                      </p>
                    ) : null}

                    {visualState === "removed" ? (
                      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-destructive">
                        <span aria-hidden="true" className="font-mono select-none">
                          −
                        </span>
                        Removed in this version
                      </p>
                    ) : null}

                    {visualState === "changed" ? (
                      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-success">
                        <span aria-hidden="true" className="font-mono select-none">
                          +
                        </span>
                        Updated in this version
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
