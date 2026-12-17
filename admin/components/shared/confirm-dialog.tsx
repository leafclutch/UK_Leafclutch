"use client"

import type { ReactNode } from "react"
import { X, type LucideIcon } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * A blocking yes/no decision. The confirm button carries the consequence in
 * its label so the action is unambiguous without reading the body again.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel,
  confirmIcon: ConfirmIcon,
  pending = false,
  destructive = true,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  pendingLabel?: string
  confirmIcon: LucideIcon
  pending?: boolean
  destructive?: boolean
  onConfirm: () => void
  children?: ReactNode
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const confirmButtonRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next)
      }}
    >
      {/* A destructive action focuses Cancel so a stray Enter is safe; a
          non-destructive one focuses the confirm so Enter goes through. */}
      <DialogContent
        className="max-w-md"
        initialFocus={destructive ? cancelButtonRef : confirmButtonRef}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button
            ref={cancelButtonRef}
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            <X aria-hidden="true" className="size-4" />
            Cancel
          </Button>
          <Button
            ref={confirmButtonRef}
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={onConfirm}
          >
            <ConfirmIcon aria-hidden="true" className="size-4" />
            {pending ? (pendingLabel ?? "Working…") : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
