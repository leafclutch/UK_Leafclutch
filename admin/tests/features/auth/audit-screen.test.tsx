import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({ loadAuditPage: vi.fn() }))

vi.mock("@/lib/actions/audit", () => actions)
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { AuditScreen } from "@/features/auth/audit-screen"
import type { AuditEntry } from "@/lib/api/types"

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: "a1",
    actor: { id: "u1", name: "Sandesh Thapa" },
    action: "content.publish",
    entity_type: "project",
    entity_id: "11111111-1111-4111-8111-111111111111",
    summary: "Published ‘Leaf refit’",
    changes: { state: "published" },
    created_at: "2026-12-03T09:30:00Z",
    ...overrides,
  } as AuditEntry
}

function renderScreen(entries: AuditEntry[] = [entry()], cursor: string | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <AuditScreen initialEntries={entries} initialCursor={cursor} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.loadAuditPage.mockResolvedValue({
    ok: true,
    data: { items: [entry()], nextCursor: null },
  })
})

describe("the audit log", () => {
  it("heads the screen and counts the entries", () => {
    renderScreen()

    expect(screen.getByRole("heading", { name: "Audit log" })).toBeInTheDocument()
    expect(screen.getByText(/1 entries|1 loaded/)).toBeInTheDocument()
  })

  it("lists the action, actor, entity and summary", () => {
    renderScreen()

    expect(screen.getByText("Sandesh Thapa")).toBeInTheDocument()
    expect(screen.getByText("Published ‘Leaf refit’")).toBeInTheDocument()
    expect(screen.getByText("Project")).toBeInTheDocument()
    expect(screen.getByText("Published")).toBeInTheDocument()
  })

  it("names a system actor when there is no staff member", () => {
    renderScreen([entry({ actor: null, action: "auth.sign_in_failed", entity_type: "user" })])

    expect(screen.getByText(/system/i)).toBeInTheDocument()
  })

  it("explains an empty log", () => {
    renderScreen([])

    expect(screen.getByText("No audit entries yet")).toBeInTheDocument()
  })

  it("opens one entry to show its metadata and changes", async () => {
    renderScreen()

    await userEvent.click(screen.getByRole("button", { name: "Open details" }))

    const sheet = await screen.findByRole("dialog")
    expect(within(sheet).getByText("Published")).toBeInTheDocument()
    expect(within(sheet).getByText("Changes")).toBeInTheDocument()
    expect(within(sheet).getByText("State")).toBeInTheDocument()
    expect(within(sheet).getByText("published")).toBeInTheDocument()
    expect(within(sheet).getByText("Technical details")).toBeInTheDocument()
  })

  it("offers another page only when the API has one", async () => {
    const { unmount } = renderScreen([entry()], "cursor-1")
    await userEvent.click(screen.getByRole("button", { name: /Load more entries/ }))
    await waitFor(() => expect(actions.loadAuditPage).toHaveBeenCalled())
    unmount()

    renderScreen([entry()], null)
    expect(screen.queryByRole("button", { name: /Load more entries/ })).not.toBeInTheDocument()
  })
})
