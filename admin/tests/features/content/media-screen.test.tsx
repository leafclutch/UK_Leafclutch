import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SaveQueueProvider } from "@/components/providers/save-queue-provider"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  loadMedia: vi.fn(),
  loadMediaPage: vi.fn(),
  removeMedia: vi.fn(),
  saveMedia: vi.fn(),
}))

vi.mock("@/lib/actions/media", () => actions)
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    email: "s@example.com",
    role: "admin",
    initials: "ST",
  }),
}))
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({
    track: async (promise: Promise<unknown>) => await promise,
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}))
vi.mock("@/components/shared/animated-list", () => ({
  AnimatedList: ({
    items,
    getKey,
    children,
    leading,
  }: {
    items: readonly unknown[]
    getKey: (item: unknown) => string
    children: (item: unknown) => React.ReactNode
    leading?: React.ReactNode
  }) => (
    <ul>
      {leading ? <li>{leading}</li> : null}
      {items.map((item) => (
        <li key={getKey(item)}>{children(item)}</li>
      ))}
    </ul>
  ),
}))

import { MediaScreen } from "@/features/content/media-screen"
import type { Media } from "@/lib/api/types"

function media(overrides: Partial<Media> = {}): Media {
  return {
    id: "m1",
    bucket: "site-media",
    object_key: "hero.jpg",
    original_filename: "hero.jpg",
    mime_type: "image/jpeg",
    byte_size: 2_500_000,
    width: 1600,
    height: 900,
    checksum: "abc",
    alt_text: "A finished loft conversion",
    visibility: "public",
    created_at: "2026-12-03T09:00:00Z",
    ...overrides,
  }
}

function renderScreen(records: Media[] = [media()], cursor: string | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <SaveQueueProvider>
        <MediaScreen initialRecords={records} initialCursor={cursor} />
      </SaveQueueProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.removeMedia.mockResolvedValue({ ok: true, data: undefined })
  actions.saveMedia.mockResolvedValue({ ok: true, data: media() })
  actions.loadMedia.mockResolvedValue({ ok: true, data: [media()] })
  actions.loadMediaPage.mockResolvedValue({ ok: true, data: { items: [], nextCursor: null } })
})

describe("the media library", () => {
  it("heads the screen and describes it", () => {
    renderScreen()

    expect(screen.getByRole("heading", { name: "Media library" })).toBeInTheDocument()
    expect(
      screen.getByText("Every image and document the site can use, and who uploaded it."),
    ).toBeInTheDocument()
  })

  it("shows each file's size, dimensions and visibility", () => {
    renderScreen()

    expect(screen.getByText("hero.jpg")).toBeInTheDocument()
    expect(screen.getByText("2.5 MB")).toBeInTheDocument()
    expect(screen.getByText("1600 × 900")).toBeInTheDocument()
    expect(screen.getByText("Public")).toBeInTheDocument()
  })

  it("warns when an image has no alt text", () => {
    renderScreen([media({ alt_text: null })])

    expect(screen.getByText("Alt text needed before this image can be used.")).toBeInTheDocument()
  })

  it("offers the upload card in an empty library", () => {
    renderScreen([])

    expect(screen.getByRole("button", { name: "Upload a file" })).toBeInTheDocument()
    expect(screen.getByText("Drop a file here")).toBeInTheDocument()
  })

  it("selects a file and deletes it after confirmation", async () => {
    renderScreen()

    await userEvent.click(screen.getByRole("checkbox", { name: "Select hero.jpg" }))

    expect(screen.getByText("1 selected")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Delete 1" }))

    const dialog = screen.getByRole("dialog")
    await userEvent.click(within(dialog).getByRole("button", { name: /Delete/ }))

    await waitFor(() =>
      expect(actions.removeMedia).toHaveBeenCalledWith({ id: "m1", path: "/media" }),
    )
  })

  it("saves an edited alt text from the inspector", async () => {
    renderScreen()

    await userEvent.click(screen.getByText("hero.jpg"))
    const inspector = await screen.findByRole("dialog")

    const alt = within(inspector).getByLabelText(/Alt text/)
    await userEvent.clear(alt)
    await userEvent.type(alt, "A repaired roof")

    await userEvent.click(within(inspector).getByRole("button", { name: "Save changes" }))

    await waitFor(() =>
      expect(actions.saveMedia).toHaveBeenCalledWith({
        id: "m1",
        path: "/media",
        patch: {
          original_filename: "hero.jpg",
          alt_text: "A repaired roof",
          visibility: "public",
          width: 1600,
          height: 900,
        },
      }),
    )
  })
})

describe("the media search filter", () => {
  it("clears a pending search debounce on unmount", () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(window, "clearTimeout")

    try {
      const { unmount } = renderScreen()

      fireEvent.change(screen.getByLabelText("Search media"), { target: { value: "roof" } })
      clearSpy.mockClear()

      unmount()

      expect(clearSpy).toHaveBeenCalled()
    } finally {
      clearSpy.mockRestore()
      vi.useRealTimers()
    }
  })
})
