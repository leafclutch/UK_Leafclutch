import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const replace = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
}))

import { ResetPasswordScreen } from "@/features/auth/reset-password-screen"

const fetchMock = vi.fn()

function json(body: Record<string, unknown>, ok = true): Response {
  return new Response(JSON.stringify(body), {
    status: ok ? 200 : 400,
    headers: { "Content-Type": "application/json" },
  })
}

function renderScreen(overrides: Partial<React.ComponentProps<typeof ResetPasswordScreen>> = {}) {
  return render(<ResetPasswordScreen requestMode={false} configured {...overrides} />)
}

async function setPassword(password: string, confirmation = password) {
  await userEvent.type(screen.getByLabelText("New password"), password)
  await userEvent.type(screen.getByLabelText("Confirm password"), confirmation)
  await userEvent.click(screen.getByRole("button", { name: /Save password/ }))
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

describe("opening a recovery link", () => {
  it("checks the server session and then asks for a new password", async () => {
    fetchMock.mockResolvedValue(json({ email: "staff@example.com" }))
    renderScreen()

    expect(screen.getByText("Checking your reset link…")).toBeInTheDocument()
    expect(await screen.findByRole("heading", { name: "Set a new password" })).toBeInTheDocument()
    expect(
      screen.getByText("For staff@example.com. Use at least 12 characters."),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/recovery/session")
  })

  it("treats an expired or missing session as a spent link", async () => {
    fetchMock.mockResolvedValue(json({}, false))
    renderScreen()

    expect(
      await screen.findByRole("heading", { name: "This reset link has expired" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Request a new link/ })).toBeInTheDocument()
  })

  it("shows the expired state straight away when the page says so", () => {
    renderScreen({ error: "expired" })

    expect(screen.getByRole("heading", { name: "This reset link has expired" })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("says when authentication is not configured", () => {
    renderScreen({ configured: false })

    expect(screen.getByText("Authentication is not configured")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("choosing a new password", () => {
  beforeEach(() => {
    fetchMock.mockResolvedValue(json({ email: "staff@example.com" }))
  })

  it("enforces the minimum length", async () => {
    renderScreen()
    await screen.findByRole("heading", { name: "Set a new password" })

    await setPassword("short")

    expect(screen.getByText("Use a password of at least 12 characters.")).toBeInTheDocument()
  })

  it("requires the confirmation to match", async () => {
    renderScreen()
    await screen.findByRole("heading", { name: "Set a new password" })

    await setPassword("a-long-enough-password", "a-different-password")

    expect(screen.getByText("The passwords do not match.")).toBeInTheDocument()
  })

  it("saves the password and finishes the session", async () => {
    renderScreen()
    await screen.findByRole("heading", { name: "Set a new password" })

    fetchMock.mockResolvedValue(json({ step: "done" }))
    await setPassword("a-long-enough-password")

    await waitFor(() =>
      expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/reset-password/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "a-long-enough-password" }),
      }),
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"))
    expect(refresh).toHaveBeenCalled()
  })
})

describe("requesting a new link", () => {
  it("confirms without revealing whether the address exists", async () => {
    fetchMock.mockResolvedValue(json({ ok: true }))
    renderScreen({ requestMode: true })

    expect(screen.getByRole("heading", { name: "Reset your password" })).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com")
    await userEvent.click(screen.getByRole("button", { name: /Send reset link/ }))

    expect(
      await screen.findByText(
        "The reset link expires after one hour. Check your spam folder if it does not arrive.",
      ),
    ).toBeInTheDocument()
  })
})
