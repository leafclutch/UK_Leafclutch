import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

import { OtpInput } from "@/features/auth/otp-input"

/** Mirrors how the sign-in screen owns the code state. */
function Harness({ onComplete }: { onComplete?: (code: string) => void } = {}) {
  const [value, setValue] = useState(["", "", "", "", "", ""])

  return <OtpInput value={value} onChange={setValue} onComplete={onComplete} />
}

function digit(n: number): HTMLInputElement {
  return screen.getByLabelText(`Digit ${n} of 6`)
}

describe("OtpInput", () => {
  it("renders six labelled digit boxes", () => {
    render(<Harness />)

    expect(screen.getByRole("group", { name: "Authenticator code" })).toBeInTheDocument()
    for (let n = 1; n <= 6; n += 1) expect(digit(n)).toBeInTheDocument()
  })

  it("accepts a typed digit and moves on", async () => {
    render(<Harness />)

    await userEvent.type(digit(1), "1")

    expect(digit(1)).toHaveValue("1")
    expect(digit(2)).toHaveFocus()
  })

  it("ignores a non-digit", async () => {
    render(<Harness />)

    await userEvent.type(digit(1), "a")

    expect(digit(1)).toHaveValue("")
  })

  it("pastes a whole code across the boxes and completes", async () => {
    const onComplete = vi.fn()
    render(<Harness onComplete={onComplete} />)

    await userEvent.click(digit(1))
    await userEvent.paste("123456")

    expect([1, 2, 3, 4, 5, 6].map((n) => digit(n).value).join("")).toBe("123456")
    expect(onComplete).toHaveBeenCalledWith("123456")
  })

  it("strips non-digits from a paste and stops at the last box", async () => {
    render(<Harness />)

    await userEvent.click(digit(1))
    await userEvent.paste("1 2-3 4 5 6 7 8")

    expect([1, 2, 3, 4, 5, 6].map((n) => digit(n).value).join("")).toBe("123456")
  })

  it("completes once the sixth digit is typed", async () => {
    const onComplete = vi.fn()
    render(<Harness onComplete={onComplete} />)

    for (const [index, value] of [..."12345"].entries()) {
      await userEvent.type(digit(index + 1), value)
    }
    expect(onComplete).not.toHaveBeenCalled()

    await userEvent.type(digit(6), "6")
    expect(onComplete).toHaveBeenCalledWith("123456")
  })

  it("clears the previous box on backspace from an empty one", async () => {
    render(<Harness />)

    await userEvent.type(digit(1), "1")
    await userEvent.type(digit(2), "2")
    await userEvent.keyboard("{Backspace}")

    expect(digit(2)).toHaveValue("")
    expect(digit(1)).toHaveValue("1")
  })

  it("disables every box while a request is in flight", () => {
    render(
      <OtpInput
        value={["", "", "", "", "", ""]}
        onChange={vi.fn()}
        disabled
        invalid
        describedBy="auth-error"
      />,
    )

    expect(digit(1)).toBeDisabled()
    expect(digit(6)).toBeDisabled()
    expect(digit(1)).toHaveAttribute("aria-invalid", "true")
    expect(digit(1)).toHaveAttribute("aria-describedby", "auth-error")
  })
})
