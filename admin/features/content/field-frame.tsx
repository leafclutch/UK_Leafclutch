import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

type FieldFrameProps = {
  id: string
  label: string
  help?: string
  required?: boolean
  requiredAtPublish?: boolean
  maxLength?: number
  length?: number
  footerAccessory?: ReactNode
  /** Set for a single labelable control; omit for grouped controls. */
  labelFor?: string
  children: ReactNode
}

export function FieldFrame({
  id,
  label,
  help,
  required,
  requiredAtPublish,
  maxLength,
  length,
  footerAccessory,
  labelFor,
  children,
}: FieldFrameProps) {
  const labelId = `${id}-label`
  const hasFooter = Boolean(help) || typeof maxLength === "number" || Boolean(footerAccessory)
  const atLimit = typeof length === "number" && typeof maxLength === "number" && length >= maxLength

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-baseline gap-2">
          {labelFor ? (
            <Label htmlFor={labelFor} className="text-[15px] font-medium">
              {label}
              {required ? (
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              ) : null}
            </Label>
          ) : (
            <p id={labelId} className="text-[15px] font-medium">
              {label}
              {required ? (
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              ) : null}
            </p>
          )}
        </div>
        {requiredAtPublish ? (
          <span className="rounded-full bg-muted px-2.5 py-1 text-sm text-muted-foreground">
            Required to publish
          </span>
        ) : null}
      </div>

      {children}

      {hasFooter ? (
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
          {help ? (
            <p id={`${id}-help`} className="text-sm text-pretty text-muted-foreground">
              {help}
            </p>
          ) : null}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
            {typeof maxLength === "number" ? (
              <span
                id={`${id}-count`}
                className={cn(
                  "shrink-0 text-sm text-muted-foreground tabular-nums",
                  atLimit && "text-warning",
                )}
              >
                {length ?? 0}/{maxLength}
              </span>
            ) : null}
            {footerAccessory}
          </div>
        </div>
      ) : null}
    </div>
  )
}
