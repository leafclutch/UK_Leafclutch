// The count-up is an animation; reduced motion renders the final figure at once.
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { FilterPill } from "@/components/shared/filter-pill"
import { ViewTabs } from "@/components/shared/view-tabs"

const VIEWS = [
  { id: "services", label: "Services" },
  { id: "categories", label: "Categories" },
]

describe("ViewTabs", () => {
  it("exposes a labelled tablist with the selected tab marked", () => {
    render(<ViewTabs label="User views" views={VIEWS} value="services" onChange={vi.fn()} />)

    expect(screen.getByRole("tablist", { name: "User views" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: /Services/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tab", { name: /Categories/ })).toHaveAttribute(
      "aria-selected",
      "false",
    )
  })

  it("keeps only the selected tab in the tab order", () => {
    render(<ViewTabs label="User views" views={VIEWS} value="categories" onChange={vi.fn()} />)

    expect(screen.getByRole("tab", { name: /Categories/ })).toHaveAttribute("tabindex", "0")
    expect(screen.getByRole("tab", { name: /Services/ })).toHaveAttribute("tabindex", "-1")
  })

  it("points each tab at the panel it owns", () => {
    render(
      <ViewTabs
        label="User views"
        views={VIEWS}
        value="services"
        onChange={vi.fn()}
        panelIdPrefix="users-panel"
      />,
    )

    expect(screen.getByRole("tab", { name: /Services/ })).toHaveAttribute(
      "aria-controls",
      "users-panel-services",
    )
  })

  it("wraps round on arrow keys", async () => {
    const onChange = vi.fn()
    render(<ViewTabs label="User views" views={VIEWS} value="services" onChange={onChange} />)

    await userEvent.type(screen.getByRole("tab", { name: /Services/ }), "{ArrowRight}")
    expect(onChange).toHaveBeenLastCalledWith("categories")

    await userEvent.type(screen.getByRole("tab", { name: /Services/ }), "{ArrowLeft}")
    expect(onChange).toHaveBeenLastCalledWith("categories")
  })

  it("changes on a click and shows the counts", async () => {
    const onChange = vi.fn()
    render(
      <ViewTabs
        label="User views"
        views={VIEWS}
        value="services"
        onChange={onChange}
        counts={{ services: 4, categories: 2 }}
      />,
    )

    await userEvent.click(screen.getByRole("tab", { name: /Categories/ }))
    expect(onChange).toHaveBeenCalledWith("categories")
    expect(await screen.findByText("4")).toBeInTheDocument()
  })
})

describe("FilterPill", () => {
  it("reports its pressed state and label", () => {
    render(
      <FilterPill active layoutId="pill" reduceMotion onClick={vi.fn()}>
        Active
      </FilterPill>,
    )

    expect(screen.getByRole("button", { name: /Active/ })).toHaveAttribute("aria-pressed", "true")
  })

  it("calls back when a pill is chosen", async () => {
    const onClick = vi.fn()
    render(
      <FilterPill active={false} layoutId="pill" reduceMotion onClick={onClick}>
        Lapsed
      </FilterPill>,
    )

    await userEvent.click(screen.getByRole("button", { name: /Lapsed/ }))

    expect(onClick).toHaveBeenCalled()
  })

  it("shows a count when one is given", async () => {
    render(
      <FilterPill active={false} layoutId="pill" reduceMotion onClick={vi.fn()} count={7}>
        Needs approval
      </FilterPill>,
    )

    expect(await screen.findByText("7")).toBeInTheDocument()
  })
})
