"use client"

import { cn } from "@/lib/utils"

/** A two-state switch, used by the field renderer and bespoke list controls. */
export function SwitchControl({
  id,
  checked,
  describedBy,
  disabled,
  label,
  ariaLabel,
  onChange,
}: {
  id: string
  checked: boolean
  describedBy?: string
  disabled?: boolean
  label: string
  /** Accessible name when no external label points at `id`, e.g. per-row switches. */
  ariaLabel?: string
  onChange: (checked: boolean) => void
}) {
  return (
    <div
      onClick={(event) => {
        // The wrapper is the click target for the label text; honour `disabled`
        // here too, not only on the inner button.
        if (disabled) return
        event.preventDefault()
        onChange(!checked)
      }}
      aria-disabled={disabled || undefined}
      className={cn(
        "flex items-center gap-3 rounded-full border bg-muted/20 px-3 py-1.5",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
      )}
    >
      <span className="text-sm text-muted-foreground">
        {label}
        {disabled ? " · Read only" : ""}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        disabled={disabled}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "border-primary bg-primary" : "border-input bg-muted",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-5 rounded-full bg-background shadow-sm transition-transform",
            checked ? "translate-x-6" : "translate-x-1",
          )}
        />
      </button>
    </div>
  )
}
