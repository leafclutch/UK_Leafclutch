"use client"

import { useRef, useState } from "react"
import type { FormValues } from "@/lib/types/forms"

type Pending = {
  key: string
  next: FormValues
  apply: (value: FormValues) => void
}

/**
 * Gate the first edit to an in-review record behind a confirm step.
 * Saving moves the record back to draft and off the review queue, so the
 * caller applies the change only after the user continues.
 */
export function useInReviewEdit() {
  const acknowledged = useRef<string | null>(null)
  const pending = useRef<Pending | null>(null)
  const [open, setOpen] = useState(false)

  function intercept(
    key: string,
    inReview: boolean,
    next: FormValues,
    apply: (value: FormValues) => void,
  ) {
    if (!inReview || acknowledged.current === key) {
      apply(next)
      return
    }

    pending.current = { key, next, apply }
    setOpen(true)
  }

  function continueEditing() {
    const queued = pending.current
    if (!queued) return
    acknowledged.current = queued.key
    pending.current = null
    setOpen(false)
    queued.apply(queued.next)
  }

  function cancel() {
    pending.current = null
    setOpen(false)
  }

  /** Forget the acknowledgement so the next in-review edit prompts again. */
  function reset() {
    acknowledged.current = null
  }

  return { open, intercept, continueEditing, cancel, reset }
}
