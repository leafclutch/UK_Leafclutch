"use client"

import { toast } from "sonner"
import type { ActionResult } from "@/lib/actions/result"

type Labels = { pending: string; success: string }
type Failure = Extract<ActionResult<never>, { ok: false }>

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again."
}

/** A failed server action, thrown so Sonner also shows its error state. */
function failureOf(error: unknown): Failure | null {
  return typeof error === "object" &&
    error !== null &&
    "ok" in error &&
    (error as { ok: unknown }).ok === false
    ? (error as Failure)
    : null
}

/**
 * Run an async action as a toast-tracked operation: pending, then success or
 * failure.
 */
export function useActionToast() {
  function track<T>(
    action: Promise<T>,
    labels: {
      pending: string
      success: string | ((value: T) => string)
      error?: string | ((error: unknown) => string)
    },
  ): Promise<T> {
    toast.promise(action, {
      loading: labels.pending,
      success: (value) =>
        typeof labels.success === "function" ? labels.success(value) : labels.success,
      error: (error) =>
        typeof labels.error === "function"
          ? labels.error(error)
          : (labels.error ?? messageOf(error)),
    })

    // Mark the rejection handled so an ignored return value cannot surface as an
    // unhandled rejection; an awaiter still receives the error.
    void action.catch(() => {})

    return action
  }

  /** The same, for a server action that reports its own failure instead of throwing. */
  async function trackResult<T>(
    action: Promise<ActionResult<T>>,
    labels: Labels,
  ): Promise<ActionResult<T>> {
    const tracked = action.then((result) => {
      if (!result.ok) throw result
      return result
    })

    toast.promise(tracked, {
      loading: labels.pending,
      success: labels.success,
      error: (error) => failureOf(error)?.message ?? messageOf(error),
    })

    return tracked.catch(
      (error): Failure =>
        failureOf(error) ?? { ok: false, message: messageOf(error), kind: "error" },
    )
  }

  /** A standalone success toast, for a follow-up step such as opening a new record. */
  function notify(message: string) {
    toast.success(message)
  }

  return { track, trackResult, notify }
}
