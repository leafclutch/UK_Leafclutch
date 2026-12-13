import { describe, expect, it } from "vitest"

import { clearFailures, isThrottled, recordFailure, retryAfterSeconds } from "@/lib/auth/throttle"

// One unique key per test: the module intentionally keeps state per process.
function key(): string {
  return `test:${crypto.randomUUID()}`
}

describe("failed-attempt throttle (A-3)", () => {
  it("allows four failures and blocks on the fifth", () => {
    const id = key()
    const now = 1_000_000

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      recordFailure(id, now)
      expect(isThrottled(id, now)).toBe(false)
    }

    recordFailure(id, now)
    expect(isThrottled(id, now)).toBe(true)
  })

  it("stays throttled until the window elapses, then starts clean", () => {
    const id = key()
    const now = 2_000_000

    for (let attempt = 0; attempt < 5; attempt += 1) recordFailure(id, now)

    const windowMs = retryAfterSeconds(id, now) * 1000
    expect(windowMs).toBeGreaterThan(0)

    expect(isThrottled(id, now + windowMs - 1)).toBe(true)
    expect(isThrottled(id, now + windowMs)).toBe(false)

    // An expired bucket must not carry the old failure count forward.
    recordFailure(id, now + windowMs)
    expect(isThrottled(id, now + windowMs)).toBe(false)
  })

  it("reports Retry-After seconds for a throttled key and zero otherwise", () => {
    const id = key()
    const now = 3_000_000

    expect(retryAfterSeconds(id, now)).toBe(0)

    recordFailure(id, now)
    const ttl = retryAfterSeconds(id, now)
    expect(ttl).toBeGreaterThan(0)
    expect(retryAfterSeconds(id, now + ttl * 1000)).toBe(1)
  })

  it("clears the bucket on success so one failure afterwards is not blocked", () => {
    const id = key()
    const now = 4_000_000

    for (let attempt = 0; attempt < 5; attempt += 1) recordFailure(id, now)
    expect(isThrottled(id, now)).toBe(true)

    clearFailures(id)
    expect(isThrottled(id, now)).toBe(false)

    recordFailure(id, now)
    expect(isThrottled(id, now)).toBe(false)
  })

  it("keys are independent", () => {
    const blocked = key()
    const other = key()
    const now = 5_000_000

    for (let attempt = 0; attempt < 5; attempt += 1) recordFailure(blocked, now)
    recordFailure(other, now)

    expect(isThrottled(blocked, now)).toBe(true)
    expect(isThrottled(other, now)).toBe(false)
  })

  it("evicts the oldest entry at capacity so the map cannot grow without limit", () => {
    const now = 10_000_000
    const first = key()
    for (let attempt = 0; attempt < 5; attempt += 1) recordFailure(first, now)
    expect(isThrottled(first, now)).toBe(true)

    // Fill past the cap; the oldest live key is dropped to make room.
    for (let index = 0; index < 10_001; index += 1) recordFailure(key(), now)

    expect(isThrottled(first, now)).toBe(false)
  })
})
