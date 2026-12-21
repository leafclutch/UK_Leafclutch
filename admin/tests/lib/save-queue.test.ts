import { afterEach, describe, expect, it, vi } from "vitest"

import type { ActionResult } from "@/lib/actions/result"
import type { ContentRecord } from "@/lib/content-state"
import { SaveQueue, saveKey, type SaveEvent, type SaveResult } from "@/lib/save-queue"

function record(versionId: string, revision: number): ContentRecord {
  return {
    id: "r1",
    slug: "record",
    revision,
    draft_state: "draft",
    draft_version_id: versionId,
    published_version_id: null,
    updatedBy: "Sandar",
    updatedAt: "3 Dec, 09:30",
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function success(value: SaveResult): Promise<ActionResult<SaveResult>> {
  return Promise.resolve({ ok: true, data: value })
}

afterEach(() => {
  vi.useRealTimers()
})

describe("SaveQueue", () => {
  it("coalesces saves while one is in flight and chains the returned version", async () => {
    const queue = new SaveQueue()
    const first = deferred<ActionResult<SaveResult>>()
    const calls: { expectedVersionId: string | null; payload: Record<string, unknown> }[] = []
    const events: SaveEvent[] = []
    queue.subscribeEvents((event) => events.push(event))

    const key = saveKey("site-settings", "s1")
    const firstSave = queue.enqueue({
      key,
      subject: "site settings",
      payload: { name: "One" },
      expectedVersionId: "v1",
      run: (expectedVersionId) => {
        calls.push({ expectedVersionId, payload: { name: "One" } })
        return first.promise
      },
    })

    const secondSave = queue.enqueue({
      key,
      subject: "site settings",
      payload: { name: "Two" },
      expectedVersionId: "v1",
      run: (expectedVersionId) => {
        calls.push({ expectedVersionId, payload: { name: "Two" } })
        return success(record("v3", 3))
      },
    })

    expect(calls).toHaveLength(1)
    expect(queue.getSnapshot().entries[0]?.status).toBe("saving")

    first.resolve({ ok: true, data: record("v2", 2) })

    await expect(firstSave).resolves.toBe(true)
    await expect(secondSave).resolves.toBe(true)
    expect(calls).toEqual([
      { expectedVersionId: "v1", payload: { name: "One" } },
      { expectedVersionId: "v2", payload: { name: "Two" } },
    ])
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({ type: "success", final: false, payload: { name: "One" } })
    expect(events[1]).toMatchObject({ type: "success", final: true, payload: { name: "Two" } })
    expect(queue.getSnapshot().entries[0]?.status).toBe("succeeded")
  })

  it("keeps the latest payload for retry after a failure", async () => {
    const queue = new SaveQueue()
    const events: SaveEvent[] = []
    const runs: (string | null)[] = []
    queue.subscribeEvents((event) => events.push(event))

    const key = saveKey("site-settings", "s1")
    let attempt = 0
    const save = queue.enqueue({
      key,
      subject: "site settings",
      payload: { name: "Changed" },
      expectedVersionId: "v1",
      run: (expectedVersionId) => {
        runs.push(expectedVersionId)
        attempt += 1
        return Promise.resolve(
          attempt === 1
            ? ({ ok: false, message: "Network down", kind: "network" } as const)
            : ({ ok: true, data: record("v2", 2) } as const),
        )
      },
    })

    await expect(save).resolves.toBe(false)
    expect(events[0]).toMatchObject({
      type: "failure",
      message: "Network down",
      payload: { name: "Changed" },
    })
    expect(queue.getSnapshot().entries[0]).toMatchObject({
      status: "failed",
      payload: { name: "Changed" },
    })
    await expect(queue.settle(key)).resolves.toBe(false)

    queue.retry(key)
    await vi.waitFor(() => expect(queue.getSnapshot().entries[0]?.status).toBe("succeeded"))
    expect(runs).toEqual(["v1", "v1"])
    expect(events[1]).toMatchObject({ type: "success", final: true })
  })

  it("stops on a conflict and keeps the newest payload", async () => {
    const queue = new SaveQueue()
    const first = deferred<ActionResult<SaveResult>>()
    const events: SaveEvent[] = []
    const runs: Record<string, unknown>[] = []
    queue.subscribeEvents((event) => events.push(event))

    const key = saveKey("faqs", "f1")
    const firstSave = queue.enqueue({
      key,
      subject: "FAQ",
      payload: { question: "One" },
      expectedVersionId: "v1",
      run: () => first.promise,
    })
    const secondSave = queue.enqueue({
      key,
      subject: "FAQ",
      payload: { question: "Two" },
      expectedVersionId: "v1",
      run: (expectedVersionId) => {
        runs.push({ expectedVersionId })
        return success(record("v3", 3))
      },
    })

    first.resolve({ ok: false, message: "Version conflict", kind: "conflict" })

    await expect(firstSave).resolves.toBe(false)
    await expect(secondSave).resolves.toBe(false)
    expect(runs).toHaveLength(0)
    expect(queue.getSnapshot().entries[0]).toMatchObject({
      status: "failed",
      conflict: true,
      payload: { question: "Two" },
    })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      type: "failure",
      conflict: true,
      payload: { question: "Two" },
    })
  })

  it("removes a succeeded entry after the success window and can forget an entry", async () => {
    vi.useFakeTimers()
    const queue = new SaveQueue()
    const key = saveKey("media", "m1")

    await queue.enqueue({
      key,
      subject: "“hero.jpg”",
      payload: { original_filename: "hero.jpg" },
      expectedVersionId: null,
      run: () =>
        success({
          id: "m1",
          bucket: "site-media",
          object_key: "hero.jpg",
          original_filename: "hero.jpg",
          mime_type: "image/jpeg",
          byte_size: 100,
          checksum: "abc",
          visibility: "public",
          created_at: "2026-12-03T09:00:00Z",
        }),
    })

    expect(queue.getSnapshot().entries).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(2000)
    expect(queue.getSnapshot().entries).toHaveLength(0)

    const second = queue.enqueue({
      key,
      subject: "“hero.jpg”",
      payload: { original_filename: "hero.jpg" },
      expectedVersionId: null,
      run: () =>
        success({
          id: "m1",
          bucket: "site-media",
          object_key: "hero.jpg",
          original_filename: "hero.jpg",
          mime_type: "image/jpeg",
          byte_size: 100,
          checksum: "abc",
          visibility: "public",
          created_at: "2026-12-03T09:00:00Z",
        }),
    })
    queue.forget(key)
    await second
    expect(queue.getSnapshot().entries).toHaveLength(0)
  })
})
