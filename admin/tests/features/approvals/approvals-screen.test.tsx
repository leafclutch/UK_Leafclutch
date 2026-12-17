import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  loadApprovalsAction: vi.fn(),
  revokeApprovalAction: vi.fn(),
}))

vi.mock("@/lib/actions/approvals", () => actions)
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
    track: vi.fn(),
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { ApprovalsScreen } from "@/features/approvals/approvals-screen"
import type { Approval } from "@/lib/api/types"
import type { ApprovalTarget } from "@/lib/api/approvals"

function approval(overrides: Partial<Approval> = {}): Approval {
  return {
    id: "a1",
    project_version_id: "v1",
    approved_by: "Jane Clarke",
    approved_on: "2026-11-01",
    expires_on: "2027-12-01",
    evidence_media_id: "11111111-1111-4111-8111-111111111111",
    created_at: "2026-11-01T09:00:00Z",
    ...overrides,
  } as Approval
}

function target(overrides: Partial<ApprovalTarget> = {}): ApprovalTarget {
  return {
    id: "p1",
    collection: "projects",
    title: "Leaf refit",
    versionId: "v1",
    versionIds: ["v1"],
    meta: "Roofing · Cheaper heat",
    ...overrides,
  }
}

function renderScreen(
  approvals: Approval[] = [approval()],
  targets: ApprovalTarget[] = [target()],
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <ApprovalsScreen approvals={approvals} targets={targets} evidence={[]} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.loadApprovalsAction.mockResolvedValue({ ok: true, data: [approval()] })
  actions.revokeApprovalAction.mockResolvedValue({
    ok: true,
    data: approval({ revoked_at: "2026-12-03T09:00:00Z" }),
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("the approvals queue", () => {
  it("heads the screen and offers to record an approval to an Admin", () => {
    renderScreen()

    expect(screen.getByRole("heading", { name: "Client approvals" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Record approval/ })).toBeInTheDocument()
  })

  it("lists the record, the client contact and the current state", async () => {
    renderScreen()

    // jsdom applies no media queries, so the table and the mobile cards both render.
    expect((await screen.findAllByText("Leaf refit")).length).toBeGreaterThan(0)
    expect(screen.getAllByText("Jane Clarke").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0)
    expect(screen.getAllByRole("button", { name: "Revoke" }).length).toBeGreaterThan(0)
  })

  it("explains an empty queue", () => {
    renderScreen([], [])

    expect(screen.getByText("Nothing to approve yet")).toBeInTheDocument()
  })

  it("filters the queue by state, defaulting to the work waiting on a decision", async () => {
    renderScreen(
      [approval()],
      [target(), target({ id: "p2", versionId: "v2", title: "Solar array" })],
    )

    // A record with no live approval for its version needs one, so the default
    // view is that queue rather than the whole list.
    expect((await screen.findAllByText("Solar array")).length).toBeGreaterThan(0)
    expect(screen.queryByText("Leaf refit")).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: /^Active/ }))

    expect(screen.getAllByText("Leaf refit").length).toBeGreaterThan(0)
    expect(screen.queryByText("Solar array")).not.toBeInTheDocument()
  })

  it("revokes an approval only after confirmation", async () => {
    renderScreen()

    const revokeButtons = await screen.findAllByRole("button", { name: "Revoke" })
    await userEvent.click(revokeButtons[0])

    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Revoke this approval?")).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole("button", { name: "Revoke" }))

    await waitFor(() =>
      expect(actions.revokeApprovalAction).toHaveBeenCalledWith({ id: "a1", path: "/approvals" }),
    )
  })
})
