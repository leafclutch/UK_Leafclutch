"use client"

import { useSyncExternalStore } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const subscribePlatform = () => () => {}
const getPlatform = (): "mac" | "other" =>
  /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? "mac" : "other"
const getServerPlatform = () => "other" as const

const KBD_CLASS =
  "inline-flex h-6 min-w-6 items-center justify-center rounded-md border bg-muted px-1.5 font-sans text-sm font-medium text-muted-foreground"

type Shortcut = { combos: string[][]; label: string }

const SHORTCUTS: Shortcut[] = [
  { combos: [["mod", "K"]], label: "Search and jump to a screen" },
  { combos: [["/"], ["Shift", "K"]], label: "Focus the page search" },
  { combos: [["mod", "S"]], label: "Save the current form" },
  { combos: [["Shift", "N"]], label: "Create a new record" },
  { combos: [["Shift", "D"]], label: "Switch between light and dark" },
  { combos: [["mod", "B"]], label: "Show or hide the sidebar" },
  { combos: [["?"]], label: "Show this list" },
  { combos: [["Esc"]], label: "Close a dialog or menu" },
]

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const isMac = useSyncExternalStore(subscribePlatform, getPlatform, getServerPlatform) === "mac"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Move around and edit without leaving the keyboard.</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-0.5">
          {SHORTCUTS.map((shortcut) => (
            <div
              key={shortcut.label}
              className="flex items-center justify-between gap-4 rounded-lg px-2 py-2 odd:bg-muted/40"
            >
              <dt className="text-[15px]">{shortcut.label}</dt>
              <dd className="flex shrink-0 items-center gap-1.5">
                {shortcut.combos.map((combo, comboIndex) => (
                  <span key={combo.join("+")} className="flex items-center gap-1.5">
                    {comboIndex > 0 && <span className="text-xs text-muted-foreground">or</span>}
                    <span className="flex items-center gap-1">
                      {combo.map((key) => (
                        <kbd key={key} className={KBD_CLASS}>
                          {key === "mod" ? (isMac ? "⌘" : "Ctrl") : key}
                        </kbd>
                      ))}
                    </span>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
