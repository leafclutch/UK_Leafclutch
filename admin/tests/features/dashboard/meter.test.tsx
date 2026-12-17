import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// The count-up is an animation; reduced motion renders the final figure at once.
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { Meter, meterFill } from "@/features/dashboard/meter"

describe("Meter", () => {
  it("exposes the value, the range and the label to assistive tech", () => {
    render(<Meter label="New" value={3} max={10} tone="info" />)

    const meter = screen.getByRole("meter", { name: "New" })

    expect(meter).toHaveAttribute("aria-valuenow", "3")
    expect(meter).toHaveAttribute("aria-valuemin", "0")
    expect(meter).toHaveAttribute("aria-valuemax", "10")
  })

  it("shows the figure and its share on the same line", () => {
    render(<Meter label="In progress" value={4} max={8} tone="warning" />)

    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("50%")).toBeInTheDocument()
  })

  it("rounds the share and never exceeds the bar", () => {
    const { rerender } = render(<Meter label="Closed" value={1} max={3} tone="success" />)
    expect(screen.getByText("33%")).toBeInTheDocument()

    rerender(<Meter label="Closed" value={9} max={3} tone="success" />)
    expect(screen.getByText("100%")).toBeInTheDocument()
  })

  it("reports no progress when there is no maximum", () => {
    render(<Meter label="Total" value={5} max={0} tone="neutral" />)

    expect(screen.getByText("0%")).toBeInTheDocument()
  })

  it("has a fill colour for every tone", () => {
    expect(Object.values(meterFill).every(Boolean)).toBe(true)
  })
})

describe("CountUp inside a meter-sized figure", () => {
  it("settles on its value", async () => {
    const { CountUp } = await import("@/components/shared/count-up")
    const { container } = render(<CountUp value={42} />)

    await waitFor(() => expect(container.textContent).toBe("42"))
  })
})
