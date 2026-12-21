import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type AlertTone = "danger" | "success" | "warning" | "info" | "neutral"

const styles: Record<AlertTone, string> = {
  danger: "bg-destructive/10 text-destructive",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  neutral: "bg-muted/60 text-muted-foreground",
}

/**
 * One-line feedback under a control or page header. Errors are announced
 * immediately; other tones are polite status updates.
 */
export function InlineAlert({
  tone = "danger",
  id,
  children,
  className,
}: {
  tone?: AlertTone
  id?: string
  children: ReactNode
  className?: string
}) {
  return (
    <p
      id={id}
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-lg px-4 py-3 text-sm text-pretty", styles[tone], className)}
    >
      {children}
    </p>
  )
}
