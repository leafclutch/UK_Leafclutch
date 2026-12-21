import { describeApiError } from "@/lib/api/errors"

export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string; kind: string }

/** Turn a thrown contract or transport error into copy the screen can render. */
export function actionFailure(error: unknown): ActionResult<never> {
  const presentation = describeApiError(error)

  return { ok: false, message: presentation.description, kind: presentation.kind }
}

/** Throw on failure so TanStack Query surfaces it; the message is the action's copy. */
export function unwrapResult<T>(result: ActionResult<T>): T {
  if (result.ok) return result.data

  throw new Error(result.message)
}
