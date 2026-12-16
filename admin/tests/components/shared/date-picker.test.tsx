import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { DatePicker } from "@/components/shared/date-picker"

describe("DatePicker", () => {
  it("shows the placeholder until a date is chosen", () => {
    render(<DatePicker value="" onChange={vi.fn()} aria-label="Received from" />)

    expect(screen.getByRole("button", { name: "Received from" })).toHaveTextContent("Pick a date")
  })

  it("formats the stored British date", () => {
    render(<DatePicker value="2026-12-03" onChange={vi.fn()} aria-label="Received from" />)

    expect(screen.getByRole("button", { name: "Received from" })).toHaveTextContent("3 Dec 2026")
  })

  it("keeps a custom placeholder", () => {
    render(
      <DatePicker value="" onChange={vi.fn()} placeholder="Any date" aria-label="Received to" />,
    )

    expect(screen.getByText("Any date")).toBeInTheDocument()
  })

  it("opens the calendar and reports the chosen day as yyyy-mm-dd", async () => {
    const onChange = vi.fn()
    render(<DatePicker value="2026-12-03" onChange={onChange} aria-label="Received from" />)

    await userEvent.click(screen.getByRole("button", { name: "Received from" }))
    // December 2026 is the month of the stored value, so day 15 is on screen.
    // react-day-picker names each day with its full date.
    await userEvent.click(await screen.findByRole("button", { name: /15 December 2026/ }))

    expect(onChange).toHaveBeenCalledWith("2026-12-15")
  })

  it("offers to clear a chosen date", async () => {
    const onChange = vi.fn()
    render(<DatePicker value="2026-12-03" onChange={onChange} aria-label="Received from" />)

    await userEvent.click(screen.getByRole("button", { name: "Received from" }))
    await userEvent.click(await screen.findByRole("button", { name: /Clear date/ }))

    expect(onChange).toHaveBeenCalledWith("")
  })

  it("hides the clear action on a required field", async () => {
    render(<DatePicker value="2026-12-03" onChange={vi.fn()} required aria-label="Approved on" />)

    await userEvent.click(screen.getByRole("button", { name: "Approved on" }))

    expect(screen.queryByRole("button", { name: /Clear date/ })).not.toBeInTheDocument()
  })

  it("disables the trigger when the field is read-only", () => {
    render(<DatePicker value="2026-12-03" onChange={vi.fn()} disabled aria-label="Approved on" />)

    expect(screen.getByRole("button", { name: "Approved on" })).toBeDisabled()
  })
})
