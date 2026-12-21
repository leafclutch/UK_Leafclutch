import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { ComponentProps } from "react"

import { MfaForm } from "@/features/auth/mfa-form"

function renderForm(overrides: Partial<ComponentProps<typeof MfaForm>> = {}) {
  const props = {
    email: "staff@example.com",
    busy: false,
    error: null,
    onSubmit: vi.fn(),
    ...overrides,
  }

  render(<MfaForm {...props} />)

  return props
}

async function enterCode(code = "123456") {
  for (const [index, value] of [...code].entries()) {
    await userEvent.type(screen.getByLabelText(`Digit ${index + 1} of 6`), value)
  }
}

describe("MfaForm", () => {
  it("asks only for a code on a returning sign-in", () => {
    renderForm()

    expect(screen.getByText("Two-step verification")).toBeInTheDocument()
    expect(screen.getByText(/Enter the six-digit code for staff@example.com/)).toBeInTheDocument()
    expect(screen.queryByLabelText("Manual setup key")).not.toBeInTheDocument()
  })

  it("shows the QR code and manual key when enrolling", () => {
    renderForm({ qrCode: "data:image/svg+xml;base64,abc", secret: "ABCDEF" })

    expect(screen.getByText("Set up two-step verification")).toBeInTheDocument()
    expect(
      screen.getByAltText("QR code for the Leafclutch staff authenticator"),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Manual setup key")).toHaveTextContent("ABCDEF")
  })

  it("submits the completed code", async () => {
    const { onSubmit } = renderForm()

    await enterCode()

    expect(onSubmit).toHaveBeenCalledWith("123456")
  })

  it("does not submit while a request is in flight", async () => {
    const { onSubmit } = renderForm({ busy: true })

    await enterCode()

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: /Verifying/ })).toBeDisabled()
    expect(screen.getByLabelText("Digit 1 of 6")).toBeDisabled()
  })

  it("announces an error on the code boxes", () => {
    renderForm({ error: "That code was not accepted. Try the next one." })

    const alert = screen.getByText("That code was not accepted. Try the next one.")

    expect(alert).toBeInTheDocument()
    expect(screen.getByLabelText("Digit 1 of 6")).toHaveAttribute("aria-describedby", "auth-error")
    expect(screen.getByLabelText("Digit 1 of 6")).toHaveAttribute("aria-invalid", "true")
  })

  it("offers a way back to the first step when given one", async () => {
    const onBack = vi.fn()
    renderForm({ onBack, backLabel: "Use a different account" })

    await userEvent.click(screen.getByRole("button", { name: /Use a different account/ }))

    expect(onBack).toHaveBeenCalled()
  })

  it("hides the back button when there is nowhere to go", () => {
    renderForm()

    expect(
      screen.queryByRole("button", { name: /Use a different account/ }),
    ).not.toBeInTheDocument()
  })
})
