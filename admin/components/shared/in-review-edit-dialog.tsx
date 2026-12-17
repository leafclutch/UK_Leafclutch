"use client"

import { PenLine } from "lucide-react"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"

/** Shown before the first edit to a record that is waiting for review. */
export function InReviewEditDialog({
  open,
  onOpenChange,
  onContinue,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onContinue: () => void
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit while in review?"
      description="This record is waiting for review. Saving a change moves it back to Draft, removes it from the review queue, and a reviewer must be asked again."
      confirmLabel="Continue editing"
      confirmIcon={PenLine}
      destructive={false}
      onConfirm={onContinue}
    />
  )
}
