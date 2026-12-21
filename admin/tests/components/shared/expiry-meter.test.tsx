import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ExpiryMeter } from "@/components/shared/expiry-meter"

describe("ExpiryMeter", () => {
  it("says when there is no expiry at all", () => {
    render(<ExpiryMeter days={null} />)

    expect(screen.getByText("No expiry")).toBeInTheDocument()
  })

  it("reads a lapsed window from a negative day count", () => {
    render(<ExpiryMeter days={-3} />)

    expect(screen.getByText("Expired")).toBeInTheDocument()
  })

  it("treats today as lapsed", () => {
    render(<ExpiryMeter days={0} />)

    expect(screen.getByText("Expired")).toBeInTheDocument()
  })

  it("counts the remaining days in the singular and plural", () => {
    const { unmount } = render(<ExpiryMeter days={1} />)
    expect(screen.getByText("1 day")).toBeInTheDocument()
    unmount()

    render(<ExpiryMeter days={45} />)
    expect(screen.getByText("45 days")).toBeInTheDocument()
  })

  it("grows the bar as the window shortens", () => {
    const width = (days: number) => {
      const { container, unmount } = render(<ExpiryMeter days={days} />)
      const bar = container.querySelector(".h-1 > span")?.className ?? ""
      unmount()

      return bar
    }

    expect(width(5)).not.toBe(width(50))
    expect(width(200)).toContain("w-full")
  })
})
