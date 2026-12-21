"use server"

import { loadPickerRecords } from "@/lib/api/pickers"
import { requireSessionUser } from "@/lib/auth/server"
import type { PickerRecords } from "@/lib/types/pickers"
import { actionFailure, type ActionResult } from "./result"

/**
 * Records the cross-screen pickers point at. The dashboard layout loads these
 * once; the client caches them under `queryKeys.pickers.all` and revalidates
 * after a content or media write.
 */
export async function loadPickerRecordsAction(): Promise<ActionResult<PickerRecords>> {
  await requireSessionUser()

  try {
    return { ok: true, data: await loadPickerRecords() }
  } catch (error) {
    return actionFailure(error)
  }
}
