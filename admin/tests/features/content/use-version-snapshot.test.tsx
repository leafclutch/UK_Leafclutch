import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({ loadContentVersion: vi.fn() }))

vi.mock("@/lib/actions/content", () => actions)

import { useVersionSnapshot } from "@/features/content/version-snapshot"

const versions = [
  {
    id: "v2",
    version_number: 2,
    created_at: "2026-12-03T09:30:00Z",
    created_by: { id: "u1", name: "Sandesh Thapa" },
  },
]

describe("useVersionSnapshot", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("ignores a version response that resolves after the dialog is closed", async () => {
    let resolveLoad: (value: unknown) => void = () => {}
    actions.loadContentVersion.mockImplementation(
      () => new Promise((resolve) => (resolveLoad = resolve)),
    )

    const { result } = renderHook(() =>
      useVersionSnapshot({
        collection: "faqs",
        recordId: "f1",
        versions,
      }),
    )

    act(() => {
      void result.current.open("v2")
    })
    expect(result.current.loading).toBe(true)

    act(() => {
      result.current.close()
    })
    expect(result.current.loading).toBe(false)

    await act(async () => {
      resolveLoad({
        ok: true,
        data: {
          ...versions[0],
          data: { collection: "faqs", question: "How long?", answer: "Six weeks." },
        },
      })
      await Promise.resolve()
    })

    expect(result.current.loading).toBe(false)
    expect(result.current.version).toBeNull()
    expect(result.current.previous).toBeNull()
    expect(result.current.error).toBeNull()
  })
})
