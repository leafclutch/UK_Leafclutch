"use client"

import { animate } from "framer-motion"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useEffect, useRef, useState } from "react"

/** A figure that counts up to its value on first paint, like the reference dashboard. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const reduceMotion = useReducedMotion()
  const [animated, setAnimated] = useState(0)
  const current = useRef(0)

  useEffect(() => {
    if (reduceMotion) return

    const controls = animate(current.current, value, {
      duration: 0.22,
      delay: 0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (next) => {
        current.current = next
        setAnimated(next)
      },
    })

    return () => controls.stop()
  }, [value, reduceMotion])

  return <span className={className}>{Math.round(reduceMotion ? value : animated)}</span>
}
