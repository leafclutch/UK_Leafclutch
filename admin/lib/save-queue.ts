import type { ActionResult } from "@/lib/actions/result"
import type { Media } from "@/lib/api/types"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

export type SaveResult = ContentRecord | Media
export type SaveStatus = "saving" | "succeeded" | "failed"

export type SaveQueueEntry = {
  key: string
  subject: string
  status: SaveStatus
  payload: FormValues
  result?: SaveResult
  error?: string
  conflict?: boolean
}

export type SaveQueueSnapshot = {
  entries: SaveQueueEntry[]
  unsettled: boolean
}

export type SaveEvent =
  | {
      key: string
      type: "success"
      result: SaveResult
      payload: FormValues
      final: boolean
    }
  | { key: string; type: "failure"; message: string; conflict: boolean; payload: FormValues }

export type SaveListener = (event: SaveEvent) => void

export type EnqueueSave = {
  key: string
  subject: string
  payload: FormValues
  expectedVersionId: string | null
  run: (expectedVersionId: string | null) => Promise<ActionResult<SaveResult>>
}

type Outcome = { value: SaveResult; versionId: string | null }

type Job = {
  subject: string
  payload: FormValues
  run: (expectedVersionId: string | null) => Promise<ActionResult<Outcome>>
}

type InternalEntry = {
  key: string
  subject: string
  status: SaveStatus
  payload: FormValues
  result?: SaveResult
  error?: string
  conflict?: boolean
  expectedVersionId: string | null
  pending: Job | null
  running: Job | null
  failed: Job | null
  waiters: Array<(ok: boolean) => void>
  removeTimer: ReturnType<typeof setTimeout> | null
}

function isContentRecord(value: SaveResult): value is ContentRecord {
  return "draft_version_id" in value
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again."
}

export function saveKey(collection: string, id: string): string {
  return `${collection}:${id}`
}

export function parseSaveKey(key: string): { collection: string; id: string } {
  const separator = key.indexOf(":")
  return { collection: key.slice(0, separator), id: key.slice(separator + 1) }
}

/** Per-record optimistic save queue with coalescing, version chaining and retry. */
export class SaveQueue {
  private entries = new Map<string, InternalEntry>()
  private subscribers = new Set<() => void>()
  private listeners = new Set<SaveListener>()
  private snapshot: SaveQueueSnapshot = { entries: [], unsettled: false }

  subscribe = (subscriber: () => void): (() => void) => {
    this.subscribers.add(subscriber)
    return () => {
      this.subscribers.delete(subscriber)
    }
  }

  getSnapshot = (): SaveQueueSnapshot => this.snapshot

  subscribeEvents = (listener: SaveListener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Start (or coalesce into) a save. Resolves true only when the record settles successfully. */
  enqueue(input: EnqueueSave): Promise<boolean> {
    const job: Job = {
      subject: input.subject,
      payload: input.payload,
      run: async (expectedVersionId) => {
        const result = await input.run(expectedVersionId)
        if (!result.ok) return result

        return {
          ok: true,
          data: {
            value: result.data,
            versionId: isContentRecord(result.data) ? result.data.draft_version_id : null,
          },
        }
      },
    }

    let entry = this.entries.get(input.key)

    if (!entry) {
      entry = {
        key: input.key,
        subject: input.subject,
        status: "saving",
        payload: input.payload,
        expectedVersionId: input.expectedVersionId,
        pending: null,
        running: null,
        failed: null,
        waiters: [],
        removeTimer: null,
      }
      this.entries.set(input.key, entry)
    } else {
      if (entry.removeTimer) {
        clearTimeout(entry.removeTimer)
        entry.removeTimer = null
      }
      if (entry.status === "succeeded") entry.expectedVersionId = input.expectedVersionId
      entry.failed = null
      entry.result = undefined
      entry.status = "saving"
      entry.error = undefined
      entry.conflict = undefined
      entry.subject = input.subject
      entry.payload = input.payload
    }

    entry.pending = job
    const settled = this.waitForIdle(entry)
    this.rebuild()
    void this.drain(entry)

    return settled
  }

  /** Resolve once this record's queue is idle; true when its latest save succeeded. */
  settle(key: string): Promise<boolean> {
    const entry = this.entries.get(key)
    if (!entry) return Promise.resolve(true)
    if (entry.status === "failed") return Promise.resolve(false)
    if (entry.status === "succeeded") return Promise.resolve(true)

    return this.waitForIdle(entry)
  }

  retry(key: string): void {
    const entry = this.entries.get(key)
    if (!entry || entry.status !== "failed" || !entry.failed) return

    entry.pending = entry.failed
    entry.failed = null
    entry.status = "saving"
    entry.error = undefined
    entry.conflict = undefined
    this.rebuild()
    void this.drain(entry)
  }

  forget(key: string): void {
    const entry = this.entries.get(key)
    if (!entry) return
    if (entry.removeTimer) clearTimeout(entry.removeTimer)
    this.entries.delete(key)
    this.rebuild()
  }

  private waitForIdle(entry: InternalEntry): Promise<boolean> {
    return new Promise((resolve) => {
      entry.waiters.push(resolve)
    })
  }

  private resolveWaiters(entry: InternalEntry, ok: boolean): void {
    const waiters = entry.waiters
    entry.waiters = []
    for (const resolve of waiters) resolve(ok)
  }

  private notify(event: SaveEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private rebuild(): void {
    const entries = Array.from(this.entries.values()).map((entry) => ({
      key: entry.key,
      subject: entry.subject,
      status: entry.status,
      payload: entry.payload,
      ...(entry.result ? { result: entry.result } : {}),
      ...(entry.error ? { error: entry.error } : {}),
      ...(entry.conflict ? { conflict: true } : {}),
    }))

    this.snapshot = {
      entries,
      unsettled: entries.some((entry) => entry.status !== "succeeded"),
    }

    for (const subscriber of this.subscribers) subscriber()
  }

  private scheduleRemove(entry: InternalEntry): void {
    if (entry.removeTimer) clearTimeout(entry.removeTimer)

    entry.removeTimer = setTimeout(() => {
      if (this.entries.get(entry.key) !== entry) return
      if (entry.status !== "succeeded" || entry.pending || entry.running) return
      this.entries.delete(entry.key)
      this.rebuild()
    }, 2000)
  }

  private async drain(entry: InternalEntry): Promise<void> {
    if (entry.running) return

    while (entry.pending) {
      const job = entry.pending
      entry.pending = null
      entry.running = job

      let result: ActionResult<Outcome>
      try {
        result = await job.run(entry.expectedVersionId)
      } catch (error) {
        result = { ok: false, message: messageOf(error), kind: "error" }
      }

      entry.running = null

      if (result.ok) {
        if (result.data.versionId) entry.expectedVersionId = result.data.versionId
        entry.result = result.data.value

        this.notify({
          key: entry.key,
          type: "success",
          result: result.data.value,
          payload: job.payload,
          final: !entry.pending,
        })

        if (entry.pending) continue

        entry.status = "succeeded"
        entry.error = undefined
        entry.conflict = undefined
        this.rebuild()
        this.resolveWaiters(entry, true)
        this.scheduleRemove(entry)
        return
      }

      const failure = { message: result.message, conflict: result.kind === "conflict" }

      if (entry.pending && !failure.conflict) continue

      const failedJob = entry.pending ?? job
      entry.pending = null
      entry.failed = failedJob
      entry.subject = failedJob.subject
      entry.payload = failedJob.payload
      entry.error = failure.message
      entry.conflict = failure.conflict
      entry.status = "failed"

      this.notify({
        key: entry.key,
        type: "failure",
        message: failure.message,
        conflict: failure.conflict,
        payload: failedJob.payload,
      })
      this.rebuild()
      this.resolveWaiters(entry, false)
      return
    }
  }
}
