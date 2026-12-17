import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "react"
import { describe, expect, it, vi } from "vitest"

import type { ReactNode } from "react"

import { RecordPickerDialog, type PickerItem } from "@/features/content/record-picker-dialog"

// The animated wrapper is presentation; render a plain list so exit animations
// cannot leave a filter result in the document.
vi.mock("@/components/shared/animated-list", () => ({
  AnimatedList: ({
    items,
    getKey,
    children,
  }: {
    items: readonly unknown[]
    getKey: (item: unknown) => string
    children: (item: unknown) => ReactNode
  }) => (
    <ul>
      {items.map((item) => (
        <li key={getKey(item)}>{children(item)}</li>
      ))}
    </ul>
  ),
}))

const ITEMS: PickerItem[] = [
  { id: "s1", title: "Roofing", meta: "Tiles and slates", group: "Exterior" },
  { id: "s2", title: "Solar", meta: "Panels", group: "Energy" },
  { id: "s3", title: "Loft", meta: "Insulation", group: "Energy" },
  { id: "s4", title: "Ungrouped" },
]

function renderDialog(overrides: Partial<ComponentProps<typeof RecordPickerDialog>> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    title: "Choose services",
    items: ITEMS,
    selectedIds: [],
    onChoose: vi.fn(),
    ...overrides,
  }

  render(<RecordPickerDialog {...props} />)

  return props
}

describe("search", () => {
  it("narrows the list to a matching title or meta", async () => {
    renderDialog()

    await userEvent.type(screen.getByRole("searchbox"), "solar")

    expect(screen.getByRole("button", { name: /Solar/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Roofing/ })).not.toBeInTheDocument()
  })

  it("matches on the meta line too", async () => {
    renderDialog()

    await userEvent.type(screen.getByRole("searchbox"), "insulation")

    expect(screen.getByRole("button", { name: /Loft/ })).toBeInTheDocument()
  })

  it("shows the empty state and can clear the search", async () => {
    renderDialog({ noun: "service" })

    await userEvent.type(screen.getByRole("searchbox"), "nothing")

    expect(screen.getByText("No matching service")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: /clear search and filters/i }))
    expect(screen.getByRole("button", { name: /Roofing/ })).toBeInTheDocument()
  })

  it("offers a clear button once a query is typed", async () => {
    renderDialog()

    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument()

    await userEvent.type(screen.getByRole("searchbox"), "r")

    await userEvent.click(screen.getByRole("button", { name: "Clear search" }))
    expect(screen.getByRole("searchbox")).toHaveValue("")
  })
})

describe("group filter", () => {
  it("shows a pill per group, with counts, and hides them when there is one group", async () => {
    renderDialog()

    expect(screen.getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: /Energy/ })).toHaveTextContent("2")

    await userEvent.click(screen.getByRole("button", { name: /Energy/ }))

    expect(screen.getByRole("button", { name: /Energy/ })).toHaveAttribute("aria-pressed", "true")
    expect(screen.queryByRole("button", { name: /Roofing/ })).not.toBeInTheDocument()
  })

  it("drops the filter row when every item shares one group", () => {
    renderDialog({ items: ITEMS.filter((item) => item.group === "Energy") })

    expect(screen.queryByRole("group", { name: "Filter by group" })).not.toBeInTheDocument()
  })

  it("keeps an ungrouped item searchable but out of the pills", () => {
    renderDialog()

    const pills = within(screen.getByRole("group", { name: "Filter by group" }))

    expect(pills.queryByRole("button", { name: /Ungrouped/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Ungrouped/ })).toBeInTheDocument()
  })
})

describe("selection", () => {
  it("reports the chosen id and stays open in multiple mode", async () => {
    const { onChoose, onOpenChange } = renderDialog()

    await userEvent.click(screen.getByRole("button", { name: /Solar/ }))

    expect(onChoose).toHaveBeenCalledWith("s2")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("marks the selected rows as pressed and counts them", () => {
    renderDialog({ selectedIds: ["s1"] })

    expect(screen.getByRole("button", { name: /Roofing/ })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByText("1 of 4 selected")).toBeInTheDocument()
  })

  it("closes after a single pick", async () => {
    const { onChoose, onOpenChange } = renderDialog({ mode: "single", selectedIds: [] })

    await userEvent.click(screen.getByRole("button", { name: /Solar/ }))

    expect(onChoose).toHaveBeenCalledWith("s2")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("shows the single-mode footer instead of a count", () => {
    renderDialog({ mode: "single", selectedIds: [] })

    expect(screen.getByText("Nothing selected yet")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Cancel/ })).toBeInTheDocument()
  })

  it("blocks a new pick at the limit but still allows deselecting", async () => {
    const { onChoose } = renderDialog({ maxItems: 1, selectedIds: ["s1"] })

    const solar = screen.getByRole("button", { name: /Solar/ })
    expect(solar).toBeDisabled()

    await userEvent.click(screen.getByRole("button", { name: /Roofing/ }))
    expect(onChoose).toHaveBeenCalledWith("s1")
  })

  it("closes from the Done button", async () => {
    const { onOpenChange } = renderDialog()

    await userEvent.click(screen.getByRole("button", { name: /Done/ }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
