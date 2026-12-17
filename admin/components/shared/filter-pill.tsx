"use client"

import { motion } from "framer-motion"
import type { ReactNode } from "react"
import { CountUp } from "@/components/shared/count-up"
import { cn } from "@/lib/utils"

/** A filter pill with a shared sliding highlight. */
export function FilterPill({
  active,
  layoutId,
  reduceMotion,
  onClick,
  count,
  children,
}: {
  active: boolean
  layoutId: string
  reduceMotion: boolean | null
  onClick: () => void
  /** Optional record count in a fixed slot so pills never shift. */
  count?: number
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          aria-hidden="true"
          layoutId={layoutId}
          className="primary-depth absolute inset-0 rounded-full shadow-button"
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 280, damping: 32, duration: 0.22 }
          }
        />
      ) : null}
      <span className="relative z-10 flex items-center gap-1">
        {children}
        {typeof count === "number" ? (
          <span className="w-6 shrink-0 text-center text-xs font-bold tabular-nums">
            <CountUp value={count} />
          </span>
        ) : null}
      </span>
    </button>
  )
}
