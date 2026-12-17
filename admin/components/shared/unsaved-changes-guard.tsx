"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Save, Trash2 } from "lucide-react"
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
 * Block leaving an editor with unsaved changes.
 *
 * In-app link clicks and the browser Back button open a dialog to stay, discard
 * or save. Reload and tab close keep the platform's own prompt: the browser
 * does not allow a custom dialog at unload, so that one cannot be replaced.
 */
export function UnsavedChangesGuard({
  dirty,
  onSave,
}: {
  dirty: boolean
  /** Persist the current edits; resolve true only once they are saved. */
  onSave: () => Promise<boolean>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [destination, setDestination] = useState<string | null>(null)
  const [backIntent, setBackIntent] = useState(false)
  const [saving, setSaving] = useState(false)
  const leaving = useRef(false)
  const saveRef = useRef<HTMLButtonElement>(null)

  // Reload and tab close: the platform prompt, not a custom dialog.
  useEffect(() => {
    if (!dirty) return
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [dirty])

  // In-app link navigation.
  useEffect(() => {
    if (!dirty) return
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as Element | null)?.closest("a[href]")
      if (!(anchor instanceof HTMLAnchorElement)) return
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return
      const href = anchor.getAttribute("href")
      if (!href || href.startsWith("#")) return
      const url = new URL(anchor.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname + url.search === window.location.pathname + window.location.search) return
      event.preventDefault()
      event.stopPropagation()
      setBackIntent(false)
      setDestination(url.pathname + url.search)
      setOpen(true)
    }
    document.addEventListener("click", handleClick, true)
    return () => document.removeEventListener("click", handleClick, true)
  }, [dirty])

  // Browser Back: a guard entry keeps the same URL, so Back only opens the dialog.
  useEffect(() => {
    if (!dirty) return
    history.pushState({ __unsavedChangesGuard: true }, "")
    function handlePop() {
      if (leaving.current) return
      setBackIntent(true)
      setDestination(null)
      setOpen(true)
    }
    window.addEventListener("popstate", handlePop)
    return () => window.removeEventListener("popstate", handlePop)
  }, [dirty])

  function stay() {
    // Re-arm the guard entry the Back press consumed.
    if (backIntent) history.pushState({ __unsavedChangesGuard: true }, "")
    setOpen(false)
    setDestination(null)
    setBackIntent(false)
  }

  function leave() {
    setOpen(false)
    if (backIntent) {
      leaving.current = true
      setBackIntent(false)
      history.back()
      return
    }
    const next = destination
    setDestination(null)
    if (next) router.push(next)
  }

  async function saveThenLeave() {
    setSaving(true)
    const saved = await onSave()
    setSaving(false)
    if (saved) leave()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) stay()
      }}
    >
      <DialogContent className="max-w-md" initialFocus={saveRef}>
        <DialogHeader>
          <DialogTitle>Unsaved changes</DialogTitle>
          <DialogDescription>Save your changes before leaving, or discard them.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={saving} onClick={stay}>
            Stay
          </Button>
          <Button type="button" variant="destructive" disabled={saving} onClick={leave}>
            <Trash2 aria-hidden="true" className="size-4" />
            Discard
          </Button>
          <Button ref={saveRef} type="button" disabled={saving} onClick={saveThenLeave}>
            <Save aria-hidden="true" className="size-4" />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
