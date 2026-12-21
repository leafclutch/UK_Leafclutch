"use client"

import { motion } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

/** Shared sliding highlight used by page tabs and editor subtabs. */
export function TabIndicator({ layoutId }: { layoutId: string }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.span
      aria-hidden="true"
      layoutId={layoutId}
      className="primary-depth absolute inset-0 rounded-full shadow-button"
      transition={reduceMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.22 }}
    />
  )
}
