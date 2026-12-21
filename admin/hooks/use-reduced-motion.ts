import * as React from "react"

const QUERY = "(prefers-reduced-motion: reduce)"

function subscribe(onChange: () => void) {
  const mediaQuery = window.matchMedia(QUERY)
  mediaQuery.addEventListener("change", onChange)
  return () => mediaQuery.removeEventListener("change", onChange)
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches
}

/**
 * The OS reduced-motion preference.
 *
 * Framer Motion's own `useReducedMotion` reads `matchMedia` during render, so a
 * reduced-motion user hydrates `true` against the server's `null` and every
 * `initial`/`animate` branch mismatches. `useSyncExternalStore` keeps the
 * server snapshot (`false`) for hydration and re-renders with the real value.
 */
export function useReducedMotion(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => false)
}
