import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const replace = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
}))

import { SignInScreen } from "@/features/auth/sign-in-screen"

const fetchMock = vi.fn()

function authResponse(body: Record<string, unknown>, ok = true): Response {
  return new Response(JSON.stringify(body), {
    status: ok ? 200 : 400,
    headers: { "Content-Type": "application/json" },
  })
}

function renderScreen(overrides: Partial<React.ComponentProps<typeof SignInScreen>> = {}) {
  return render(<SignInScreen configured preview={false} {...overrides} />)
}

async function signIn(email = "staff@example.com", password = "secret") {
  await userEvent.type(screen.getByLabelText("Email"), email)
  await userEvent.type(screen.getByLabelText("Password"), password)
  await userEvent.click(screen.getByRole("button", { name: /Continue/ }))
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

describe("the credentials step", () => {
  it("shows the reason it was sent back a reason", () => {
    renderScreen({ reason: "expired" })

    expect(screen.getByText("Your session expired. Sign in again.")).toBeInTheDocument()
  })

  it("names the 12-hour idle timeout", () => {
    renderScreen({ reason: "idle" })

    expect(
      screen.getByText("You were signed out after 12 hours of inactivity."),
    ).toBeInTheDocument()
  })

  it("rejects an address that is not an email without calling the API", async () => {
    renderScreen()

    await signIn("nope", "secret")

    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("requires a password", async () => {
    renderScreen()

    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com")
    await userEvent.click(screen.getByRole("button", { name: /Continue/ }))

    expect(screen.getByText("Enter your password.")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends the trimmed address to the sign-in route", async () => {
    fetchMock.mockResolvedValue(authResponse({ step: "done" }))
    renderScreen()

    await signIn("  staff@example.com  ", "secret")

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "staff@example.com", password: "secret" }),
    })
  })

  it("leaves for the requested page once the session is complete", async () => {
    fetchMock.mockResolvedValue(authResponse({ step: "done" }))
    renderScreen({ next: "/projects" })

    await signIn()

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/projects"))
    expect(refresh).toHaveBeenCalled()
  })

  it("discards an off-site next target and stays on this origin", async () => {
    fetchMock.mockResolvedValue(authResponse({ step: "done" }))
    renderScreen({ next: "https://evil.test/steal" })

    await signIn()

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"))
  })

  it("shows the message the route returned on failure", async () => {
    fetchMock.mockResolvedValue(
      authResponse({ error: { message: "The email or password is incorrect." } }, false),
    )
    renderScreen()

    await signIn()

    expect(await screen.findByText("The email or password is incorrect.")).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it("offers to reveal the password", async () => {
    renderScreen()

    await userEvent.click(screen.getByRole("button", { name: "Show password" }))

    expect(screen.getByRole("button", { name: "Hide password" })).toBeInTheDocument()
  })
})

describe("the authenticator step", () => {
  it("asks for the code when the session needs MFA", async () => {
    fetchMock.mockResolvedValue(authResponse({ step: "mfa" }))
    renderScreen()

    await signIn()

    expect(await screen.findByText("Two-step verification")).toBeInTheDocument()
    expect(screen.getByLabelText("Digit 1 of 6")).toBeInTheDocument()
  })

  it("submits the code and finishes", async () => {
    fetchMock
      .mockResolvedValueOnce(authResponse({ step: "mfa" }))
      .mockResolvedValueOnce(authResponse({ step: "done" }))
    renderScreen()

    await signIn()
    const digits = await screen.findAllByLabelText(/Digit \d of 6/)
    for (const [index, digit] of [..."123456"].entries()) {
      await userEvent.type(digits[index], digit)
    }

    await waitFor(() =>
      expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "123456" }),
      }),
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"))
  })

  it("enrols a new authenticator when none is set up", async () => {
    fetchMock
      .mockResolvedValueOnce(authResponse({ step: "mfa" }))
      .mockResolvedValueOnce(authResponse({ step: "enrol" }))
    fetchMock.mockResolvedValueOnce(authResponse({ step: "mfa" }))
    renderScreen()

    await signIn()

    expect(await screen.findByText("Two-step verification")).toBeInTheDocument()
  })

  it("shows the QR code and manual key for a first-time enrolment", async () => {
    // Sign-in reports no step, so the screen enrols a new authenticator.
    fetchMock
      .mockResolvedValueOnce(authResponse({}))
      .mockResolvedValueOnce(
        authResponse({ qrCode: "data:image/svg+xml;base64,abc", secret: "ABCDEF" }),
      )
    renderScreen()

    await signIn()

    expect(await screen.findByText("Set up two-step verification")).toBeInTheDocument()
    expect(screen.getByLabelText("Manual setup key")).toHaveTextContent("ABCDEF")
  })

  it("reports a failed code and stays on the step", async () => {
    fetchMock
      .mockResolvedValueOnce(authResponse({ step: "mfa" }))
      .mockResolvedValueOnce(
        authResponse(
          { error: { message: "That code was not accepted. Try the next one." } },
          false,
        ),
      )
    renderScreen()

    await signIn()
    const digits = await screen.findAllByLabelText(/Digit \d of 6/)
    for (const [index, digit] of [..."123456"].entries()) {
      await userEvent.type(digits[index], digit)
    }

    expect(
      await screen.findByText("That code was not accepted. Try the next one."),
    ).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })
})

describe("the password reset step", () => {
  it("asks for an address and confirms without revealing whether it exists", async () => {
    fetchMock.mockResolvedValue(authResponse({ ok: true }))
    renderScreen()

    await userEvent.click(screen.getByRole("button", { name: /Forgotten your password/ }))

    expect(screen.getByRole("heading", { name: "Reset your password" })).toBeInTheDocument()
    expect(
      screen.getByText("We will email a reset link if the address belongs to a staff account."),
    ).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com")
    await userEvent.click(screen.getByRole("button", { name: /Send reset link/ }))

    expect(
      await screen.findByText("Check your inbox. The link expires after one hour."),
    ).toBeInTheDocument()
  })

  it("returns to the credentials step", async () => {
    renderScreen()

    await userEvent.click(screen.getByRole("button", { name: /Forgotten your password/ }))
    await userEvent.click(screen.getByRole("button", { name: /Back to sign in/ }))

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument()
  })
})

describe("the preview entry", () => {
  it("is hidden unless preview mode is on", () => {
    renderScreen()

    expect(
      screen.queryByRole("button", { name: /Preview the panel with sample data/ }),
    ).not.toBeInTheDocument()
  })

  it("signs in through the preview route", async () => {
    fetchMock.mockResolvedValue(authResponse({ step: "done" }))
    // The preview entry only exists where Supabase is not configured.
    renderScreen({ configured: false, preview: true })

    await userEvent.click(
      screen.getByRole("button", { name: /Preview the panel with sample data/ }),
    )

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/preview", expect.anything()),
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"))
  })
})

describe("an unconfigured deployment", () => {
  it("says authentication is not configured and blocks sign-in", () => {
    renderScreen({ configured: false })

    expect(screen.getByText("Authentication is not configured")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Continue/ })).toBeDisabled()
  })
})
