"use client"

import { Save, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * The Discard + Save-changes pair every editor action bar carries.
 *
 * Renders inline, so the caller owns the surrounding flex container and any
 * sibling actions. `saving` swaps the save label; `pending` disables both while
 * a write is in flight.
 */
export function EditorActionBar({
  dirty,
  pending,
  saving,
  onDiscard,
  onSave,
}: {
  dirty: boolean
  pending: boolean
  saving: boolean
  onDiscard: () => void
  onSave: () => void
}) {
  return (
    <>
      <Button type="button" variant="ghost" disabled={!dirty || pending} onClick={onDiscard}>
        <Undo2 aria-hidden="true" className="size-4" />
        Discard
      </Button>
      <Button
        type="button"
        data-save-primary=""
        aria-keyshortcuts="Control+S Meta+S"
        disabled={!dirty || pending}
        onClick={onSave}
      >
        <Save aria-hidden="true" className="size-4" />
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </>
  )
}
