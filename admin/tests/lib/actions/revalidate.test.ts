import { describe, expect, it, vi } from "vitest"

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }))

vi.mock("next/cache", () => cache)

import { revalidateAfterWrite } from "@/lib/actions/revalidate"

describe("revalidateAfterWrite", () => {
  it("refreshes the route when the cache is available", () => {
    revalidateAfterWrite("/faqs")

    expect(cache.revalidatePath).toHaveBeenCalledWith("/faqs")
  })

  it("does not throw when a committed write's cache refresh fails", () => {
    cache.revalidatePath.mockImplementation(() => {
      throw new Error("no cache")
    })

    expect(() => revalidateAfterWrite("/faqs")).not.toThrow()
  })
})
