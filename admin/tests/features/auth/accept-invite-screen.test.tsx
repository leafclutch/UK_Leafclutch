import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const replace = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
}))

import { AcceptInviteScreen } from "@/features/auth/accept-invite-screen"

const INVITE = {
  name: "Prince Shrestha",
  email: "prince@leafclutch.co.uk",
  role: "Editor" as const,
}
const fetchMock = vi.fn()

function json(body: Record<string, unknown>, ok = true): Response {
  return new Response(JSON.stringify(body), {
    status: ok ? 200 : 400,
    headers: { "Content-Type": "application/json" },
  })
}

function renderScreen() {
  return render(<AcceptInviteScreen invite={INVITE} />)
}

async function submit(password: string, confirmation = password) {
  await userEvent.type(screen.getByLabelText("Password"), password)
  await userEvent.type(screen.getByLabelText("Confirm password"), confirmation)
  await userEvent.click(screen.getByRole("button", { name: /Create account/ }))
}

beforeEach(() => {
  fetchMock.mockReset()
  replace.mockReset()
  refresh.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the invitation", () => {
  it("greets the invitee by first name and names the account details", () => {
    renderScreen()

    expect(screen.getByText("Staff invitation")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Welcome, Prince" })).toBeInTheDocument()
    expect(screen.getByText("prince@leafclutch.co.uk")).toBeInTheDocument()
    expect(screen.getByText(/Editor account/)).toBeInTheDocument()
  })

  it("requires at least twelve characters without calling the API", async () => {
    renderScreen()

    await submit("short")

    expect(screen.getByText("Use a password of at least 12 characters.")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("requires the confirmation to match", async () => {
    renderScreen()

    await submit("a-long-enough-password", "a-different-password")

    expect(screen.getByText("The passwords do not match.")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("accepts the invitation and finishes the session", async () => {
    fetchMock.mockResolvedValue(json({ step: "done" }))
    renderScreen()

    await submit("a-long-enough-password")

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/accept-invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "a-long-enough-password" }),
    })
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"))
    expect(refresh).toHaveBeenCalled()
  })

  it("asks for an authenticator code when the account needs MFA", async () => {
    fetchMock.mockResolvedValue(json({ step: "mfa" }))
    renderScreen()

    await submit("a-long-enough-password")

    expect(await screen.findByText("Two-step verification")).toBeInTheDocument()
  })

  it("enrols a first authenticator and shows the setup key", async () => {
    fetchMock
      .mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(json({ qrCode: "data:image/svg+xml;base64,abc", secret: "ABCDEF" }))
    renderScreen()

    await submit("a-long-enough-password")

    expect(await screen.findByText("Set up two-step verification")).toBeInTheDocument()
    expect(screen.getByLabelText("Manual setup key")).toHaveTextContent("ABCDEF")
  })

  it("shows the message the route returned", async () => {
    fetchMock.mockResolvedValue(json({ error: { message: "This invitation has expired." } }, false))
    renderScreen()

    await submit("a-long-enough-password")

    expect(await screen.findByText("This invitation has expired.")).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })
})
