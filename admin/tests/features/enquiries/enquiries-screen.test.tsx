import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  addEnquiryNoteAction: vi.fn(),
  loadEnquiryPage: vi.fn(),
  removeEnquiry: vi.fn(),
  saveEnquiry: vi.fn(),
}))

vi.mock("@/lib/actions/enquiries", () => actions)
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

import { EnquiriesScreen } from "@/features/enquiries/enquiries-screen"
import type { EnquiryDetail } from "@/lib/api/types"

function enquiry(overrides: Partial<EnquiryDetail> = {}): EnquiryDetail {
  return {
    id: "e1",
    name: "Alice Cooper",
    email: "alice@example.com",
    company: "Cooper Roofing",
    service_label: "Loft conversion",
    message: "Do you cover Leeds? We need a loft conversion.",
    source_page: "/contact",
    status: "New",
    created_at: "2026-12-03T09:00:00Z",
    notes: [],
    ...overrides,
  }
}

function renderScreen(records: EnquiryDetail[] = [enquiry()], cursor: string | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  const wrap = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )

  return render(<EnquiriesScreen initialRecords={records} initialCursor={cursor} />, {
    wrapper: wrap,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  // The query refetches on mount; keep returning the record so the open sheet stays.
  actions.loadEnquiryPage.mockResolvedValue({
    ok: true,
    data: { items: [enquiry()], nextCursor: null },
  })
  actions.saveEnquiry.mockResolvedValue({ ok: true, data: enquiry({ status: "Closed" }) })
  actions.removeEnquiry.mockResolvedValue({ ok: true, data: undefined })
  actions.addEnquiryNoteAction.mockResolvedValue({
    ok: true,
    data: { id: "n1", body: "Called back", created_at: "2026-12-03T10:00:00Z" },
  })
})

describe("the enquiry board", () => {
  it("heads the screen and links the CSV export", async () => {
    renderScreen()

    expect(screen.getByRole("heading", { name: "Enquiries" })).toBeInTheDocument()
    const exportControl = screen.getByRole("button", { name: /Export CSV/ })
    expect(exportControl).toHaveAttribute("href", "/api/admin/enquiries/export")
  })

  it("splits the inbox into the three status columns", () => {
    renderScreen([
      enquiry(),
      enquiry({ id: "e2", name: "Bob Stone", status: "In progress" }),
      enquiry({ id: "e3", name: "Cleo Marsh", status: "Closed" }),
    ])

    for (const status of ["New", "In progress", "Closed"]) {
      expect(screen.getAllByRole("heading", { name: status }).length).toBeGreaterThan(0)
    }
  })

  it("places each card in its own column", () => {
    renderScreen([enquiry(), enquiry({ id: "e2", name: "Bob Stone", status: "In progress" })])

    const columns = ["New", "In progress", "Closed"].map((status) =>
      screen.getByRole("region", { name: status }),
    )
    const names = columns.map((column) => column.textContent)

    expect(names[0]).toContain("Alice Cooper")
    expect(names[1]).toContain("Bob Stone")
  })

  it("explains an empty inbox", () => {
    renderScreen([])

    expect(screen.getByText("No enquiries yet")).toBeInTheDocument()
    expect(
      screen.getByText("Messages sent through the public contact form appear here."),
    ).toBeInTheDocument()
  })

  it("offers to load more when the API has another page", async () => {
    renderScreen([enquiry()], "cursor-1")

    await userEvent.click(screen.getByRole("button", { name: /Load more enquiries/ }))

    await waitFor(() => expect(actions.loadEnquiryPage).toHaveBeenCalled())
  })
})

describe("one enquiry", () => {
  it("opens to show the message and the contact details", async () => {
    renderScreen()

    fireEvent.click(screen.getByText("Alice Cooper"))
    const sheet = await screen.findByRole("dialog")

    expect(within(sheet).getByText(/Do you cover Leeds/)).toBeInTheDocument()
    expect(within(sheet).getByText("alice@example.com")).toBeInTheDocument()
    expect(within(sheet).getByText("Cooper Roofing")).toBeInTheDocument()
    expect(within(sheet).getByText("Loft conversion")).toBeInTheDocument()
  })

  it("adds an internal note", async () => {
    renderScreen()

    fireEvent.click(screen.getByText("Alice Cooper"))
    const sheet = await screen.findByRole("dialog")

    await userEvent.type(within(sheet).getByLabelText("New note"), "Called back")
    await userEvent.click(within(sheet).getByRole("button", { name: /Add note/ }))

    await waitFor(() =>
      expect(actions.addEnquiryNoteAction).toHaveBeenCalledWith({
        id: "e1",
        body: "Called back",
        path: "/enquiries",
      }),
    )
  })

  it("deletes only after confirmation", async () => {
    renderScreen()

    fireEvent.click(screen.getByRole("button", { name: "Delete enquiry from Alice Cooper" }))

    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Delete this enquiry?")).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole("button", { name: /^Delete/ }))

    await waitFor(() =>
      expect(actions.removeEnquiry).toHaveBeenCalledWith({ id: "e1", path: "/enquiries" }),
    )
  })
})

describe("the search filter", () => {
  it("clears a pending search debounce on unmount", () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(window, "clearTimeout")

    try {
      const { unmount } = renderScreen()

      fireEvent.change(screen.getByLabelText("Search enquiries"), { target: { value: "leeds" } })
      clearSpy.mockClear()

      unmount()

      expect(clearSpy).toHaveBeenCalled()
    } finally {
      clearSpy.mockRestore()
      vi.useRealTimers()
    }
  })
})
