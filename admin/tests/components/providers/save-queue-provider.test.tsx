import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const toasts = vi.hoisted(() => ({
  loading: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock("sonner", () => ({ toast: toasts }))

import { SaveQueueProvider, useSaveQueue } from "@/components/providers/save-queue-provider"
import type { ActionResult } from "@/lib/actions/result"
import type { ContentRecord } from "@/lib/content-state"
import type { SaveResult } from "@/lib/save-queue"

function record(): ContentRecord {
  return {
    id: "s1",
    slug: "",
    revision: 2,
    draft_state: "draft",
    draft_version_id: "v2",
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

function Harness({ save }: { save: () => Promise<ActionResult<SaveResult>> }) {
  const queue = useSaveQueue()

  return (
    <button
      type="button"
      onClick={() =>
        void queue.enqueue({
          key: "site-settings:s1",
          subject: "site settings",
          payload: { name: "Leafclutch" },
          expectedVersionId: "v1",
          run: () => save(),
        })
      }
    >
      Trigger save
    </button>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("SaveQueueProvider toasts", () => {
  it("shows loading then updates the same toast to success", async () => {
    const pending = deferred<ActionResult<SaveResult>>()

    render(
      <SaveQueueProvider>
        <Harness save={() => pending.promise} />
      </SaveQueueProvider>,
    )

    await userEvent.click(screen.getByRole("button", { name: "Trigger save" }))

    await waitFor(() =>
      expect(toasts.loading).toHaveBeenCalledWith("Saving site settings…", {
        id: "save:site-settings:s1",
      }),
    )

    pending.resolve({ ok: true, data: record() })

    await waitFor(() =>
      expect(toasts.success).toHaveBeenCalledWith("Site settings saved", {
        id: "save:site-settings:s1",
      }),
    )
  })

  it("shows a persistent error toast whose Retry action retries the save", async () => {
    let attempt = 0
    const save = () =>
      Promise.resolve(
        attempt++ === 0
          ? ({ ok: false, message: "Network down", kind: "network" } as const)
          : ({ ok: true, data: record() } as const),
      )

    render(
      <SaveQueueProvider>
        <Harness save={save} />
      </SaveQueueProvider>,
    )

    await userEvent.click(screen.getByRole("button", { name: "Trigger save" }))

    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        "Couldn’t save site settings",
        expect.objectContaining({
          id: "save:site-settings:s1",
          description: "Network down",
          duration: Infinity,
          closeButton: true,
          action: expect.objectContaining({ label: "Retry" }),
        }),
      ),
    )

    const options = toasts.error.mock.calls[0]?.[1] as {
      action: { onClick: () => void }
    }
    options.action.onClick()

    await waitFor(() =>
      expect(toasts.success).toHaveBeenCalledWith("Site settings saved", {
        id: "save:site-settings:s1",
      }),
    )
  })
})
