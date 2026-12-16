import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const nav = vi.hoisted(() => ({ hardNavigate: vi.fn() }))
const query = vi.hoisted(() => ({ clear: vi.fn() }))
const track = vi.fn((promise: Promise<unknown>) => promise)

vi.mock("@/lib/navigate", () => nav)
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ clear: query.clear }) }))
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    email: "sandesh@leafclutch.co.uk",
    role: "admin",
    initials: "ST",
  }),
}))
vi.mock("@/hooks/use-action-toast", () => ({ useActionToast: () => ({ track }) }))

import { UserMenu } from "@/components/layout/user-menu"

const fetchMock = vi.fn()

beforeEach(() => {
  nav.hardNavigate.mockReset()
  query.clear.mockReset()
  track.mockClear()
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("UserMenu", () => {
  it("names the account on the trigger", () => {
    render(<UserMenu />)

    expect(
      screen.getByRole("button", { name: "Account menu for Sandesh Thapa" }),
    ).toBeInTheDocument()
  })

  it("shows the name, email and a sign-out item", async () => {
    render(<UserMenu />)

    await userEvent.click(screen.getByRole("button", { name: "Account menu for Sandesh Thapa" }))

    expect(await screen.findByText("sandesh@leafclutch.co.uk")).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: /Sign out/ })).toBeInTheDocument()
  })

  it("signs out, clears the client caches and returns to the sign-in page", async () => {
    render(<UserMenu />)

    await userEvent.click(screen.getByRole("button", { name: "Account menu for Sandesh Thapa" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Sign out/ }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-out", { method: "POST" }),
    )
    await waitFor(() => expect(nav.hardNavigate).toHaveBeenCalledWith("/login"))
    expect(query.clear).toHaveBeenCalled()
  })

  it("stays signed in and keeps the caches when sign-out fails", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }))
    render(<UserMenu />)

    await userEvent.click(screen.getByRole("button", { name: "Account menu for Sandesh Thapa" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Sign out/ }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(nav.hardNavigate).not.toHaveBeenCalled()
    expect(query.clear).not.toHaveBeenCalled()
  })
})
