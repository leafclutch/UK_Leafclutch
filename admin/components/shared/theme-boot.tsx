"use client"

import { useLayoutEffect } from "react"

/**
 * Re-applies the stored theme after React's dev remount clears the class the
 * inline script set, and mirrors the class onto native `color-scheme` (Lightning
 * CSS drops `color-scheme` on non-root selectors). No-op in production.
 * Must match the script in app/layout.tsx.
 */
export function ThemeBoot() {
  useLayoutEffect(() => {
    const root = document.documentElement
    const stored = localStorage.getItem("theme")
    const dark = stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches
    root.classList.toggle("dark", dark)

    const sync = () => {
      root.style.colorScheme = root.classList.contains("dark") ? "dark" : "light"
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  return null
}
