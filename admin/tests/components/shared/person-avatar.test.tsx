import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PersonAvatar } from "@/components/shared/person-avatar"

describe("PersonAvatar", () => {
  it("derives initials from the first and last name", () => {
    render(<PersonAvatar name="Sandesh Thapa" />)

    expect(screen.getByText("ST")).toBeInTheDocument()
  })

  it("uses one letter for a single-word name", () => {
    render(<PersonAvatar name="Prince" />)

    expect(screen.getByText("P")).toBeInTheDocument()
  })

  it("ignores extra whitespace", () => {
    render(<PersonAvatar name="  Rakesh   Kumar  Shrestha  " />)

    expect(screen.getByText("RS")).toBeInTheDocument()
  })

  it("degrades to a question mark without a name", () => {
    render(<PersonAvatar name="   " />)

    expect(screen.getByText("?")).toBeInTheDocument()
  })

  it("picks the same gradient for the same name every time", () => {
    const { container, unmount } = render(<PersonAvatar name="Sandesh Thapa" />)
    const first = container.querySelector(".bg-linear-to-br")?.className

    unmount()
    const second = render(<PersonAvatar name="Sandesh Thapa" />).container.querySelector(
      ".bg-linear-to-br",
    )?.className

    expect(first).toBe(second)
  })
})
