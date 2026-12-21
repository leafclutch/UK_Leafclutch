"use client"

import { useEffect, useState } from "react"
import { CommandSearch } from "@/components/layout/command-search"
import { KeyboardShortcutsDialog } from "@/components/layout/keyboard-shortcuts"
import { LondonClock } from "@/components/layout/london-clock"
import { UserMenu } from "@/components/layout/user-menu"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { ThemeToggler } from "@/components/ui/theme-toggler"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export function AppTopbar() {
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { state } = useSidebar()

  useEffect(() => {
    function visibleAction(selector: string): HTMLButtonElement | null {
      for (const node of document.querySelectorAll<HTMLButtonElement>(selector)) {
        if (node.getClientRects().length > 0) return node
      }
      return null
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey

      // Save replaces the browser's save dialog and works from inside fields.
      if (mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s") {
        const save = visibleAction("[data-save-primary]")
        if (!save) return
        event.preventDefault()
        if (!save.disabled) save.click()
        return
      }

      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      if (typing) return

      if (target instanceof Element && target.closest('[role="dialog"]')) return

      const key = event.key.toLowerCase()
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey

      if (plain && event.shiftKey && key === "n") {
        const create = visibleAction("[data-new-record]")
        if (!create) return
        event.preventDefault()
        if (!create.disabled) create.click()
        return
      }

      if (plain && event.key === "?") {
        event.preventDefault()
        setShortcutsOpen(true)
        return
      }

      const isShiftK = plain && event.shiftKey && key === "k"
      const isShiftD = plain && event.shiftKey && key === "d"
      // "/" is Firefox's native quick-find; claiming it here keeps search in-app.
      const isSlash = plain && event.key === "/"
      if (!isShiftK && !isShiftD && !isSlash) return

      if (isShiftD) {
        const toggle = document.querySelector<HTMLButtonElement>("[data-theme-toggle]")
        if (!toggle) return
        event.preventDefault()
        toggle.click()
        return
      }

      const search = document.querySelector<HTMLInputElement>("[data-page-search]:not([disabled])")
      if (!search) return
      event.preventDefault()
      search.focus()
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <>
      <header className="sticky top-3 z-20 mx-4 mt-3 grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-background/70 px-3 backdrop-blur-xl sm:px-4 lg:mx-6">
        <div className="relative flex h-full min-w-0 items-center gap-3">
          <Tooltip>
            <TooltipTrigger
              render={
                <SidebarTrigger className="-ml-1 size-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" />
              }
            />
            <TooltipContent>
              {state === "collapsed" ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
          <Separator
            orientation="vertical"
            className="absolute top-1/2 left-8 h-8 -translate-y-1/2"
          />
          <CommandSearch />
        </div>
        <div className="flex h-full items-center justify-center">{/* center content */}</div>
        <div className="flex h-full items-center gap-2 justify-self-end">
          <LondonClock />
          <Tooltip>
            <TooltipTrigger
              render={
                <ThemeToggler
                  data-theme-toggle=""
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-hidden transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-5"
                  aria-label="Toggle theme"
                />
              }
            />
            <TooltipContent>
              Toggle theme
              <kbd
                data-slot="kbd"
                className="rounded-full bg-background/20 px-1.5 py-0.5 text-xs font-medium"
              >
                Shift+D
              </kbd>
            </TooltipContent>
          </Tooltip>
          <UserMenu onShowShortcuts={() => setShortcutsOpen(true)} />
        </div>
      </header>
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </>
  )
}
