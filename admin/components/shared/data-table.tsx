import type { ReactNode } from "react"

import { Table } from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** The shared card-and-table shell every record table sits in. */
export function DataTable({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-card shadow-card", className)}>
      <Table>{children}</Table>
    </div>
  )
}
