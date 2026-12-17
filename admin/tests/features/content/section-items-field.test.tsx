import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PickerRecords } from "@/lib/types/pickers"
import type { SectionItemsField as SectionItemsFieldDefinition } from "@/lib/types/fields"

const records = vi.hoisted(() => ({ current: {} as PickerRecords }))

vi.mock("@/components/providers/picker-records-provider", () => ({
  usePickerRecords: () => records.current,
}))

import { SectionItemsField } from "@/features/content/section-items-field"

const ID = "content-edit-items"

function field(overrides: Partial<SectionItemsFieldDefinition> = {}): SectionItemsFieldDefinition {
  return {
    name: "items",
    label: "Featured services",
    control: "section-items",
    itemKind: "service",
    order: "array",
    itemLabel: "service",
    ...overrides,
  } as SectionItemsFieldDefinition
}

beforeEach(() => {
  records.current = {
    service: [
      { id: "s1", title: "Roofing", meta: "Tiles", group: "Exterior" },
      { id: "s2", title: "Solar", meta: "Panels", group: "Energy" },
    ],
    project: [],
    proof_figure: [],
    testimonial: [],
    media: [],
  }
})

describe("SectionItemsField", () => {
  it("shows the selected count and lists each chosen record in order", () => {
    render(
      <SectionItemsField
        field={field()}
        value={[
          { item_id: "s1", item_kind: "service", sort_order: 0 },
          { item_id: "s2", item_kind: "service", sort_order: 1 },
        ]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByText(/2 of 2 selected/)).toBeInTheDocument()
    expect(screen.getByText("Roofing")).toBeInTheDocument()
    expect(screen.getByText("Solar")).toBeInTheDocument()
  })

  it("falls back to the raw id when the record is unknown", () => {
    render(
      <SectionItemsField
        field={field({ maxItems: 5 })}
        value={[{ item_id: "ghost", item_kind: "service", sort_order: 0 }]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByText("ghost")).toBeInTheDocument()
  })

  it("prompts to add when nothing is chosen", () => {
    render(<SectionItemsField field={field()} value={[]} onChange={vi.fn()} id={ID} />)

    expect(screen.getByText(/Nothing selected yet/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Add service/ })).toBeInTheDocument()
  })

  it("removes a record and renumbers the sort order", async () => {
    const onChange = vi.fn()
    render(
      <SectionItemsField
        field={field()}
        value={[
          { item_id: "s1", item_kind: "service", sort_order: 0 },
          { item_id: "s2", item_kind: "service", sort_order: 1 },
        ]}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Remove Roofing" }))

    expect(onChange).toHaveBeenCalledWith([{ item_id: "s2", item_kind: "service", sort_order: 0 }])
  })

  it("moves a record up and renumbers", async () => {
    const onChange = vi.fn()
    render(
      <SectionItemsField
        field={field()}
        value={[
          { item_id: "s1", item_kind: "service", sort_order: 0 },
          { item_id: "s2", item_kind: "service", sort_order: 1 },
        ]}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Move Solar up" }))

    expect(onChange).toHaveBeenCalledWith([
      { item_id: "s2", item_kind: "service", sort_order: 0 },
      { item_id: "s1", item_kind: "service", sort_order: 1 },
    ])
  })

  it("disables the up arrow on the first row and the down arrow on the last", () => {
    render(
      <SectionItemsField
        field={field()}
        value={[
          { item_id: "s1", item_kind: "service", sort_order: 0 },
          { item_id: "s2", item_kind: "service", sort_order: 1 },
        ]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByRole("button", { name: "Move Roofing up" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Move Solar down" })).toBeDisabled()
  })

  it("hides reordering when the field orders by the records themselves", () => {
    render(
      <SectionItemsField
        field={field({ order: "sort_order" })}
        value={[{ item_id: "s1", item_kind: "service", sort_order: 0 }]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.queryByRole("button", { name: /^Move/ })).not.toBeInTheDocument()
    expect(screen.getByText(/order follows the records/)).toBeInTheDocument()
  })

  it("picks a record through the dialog", async () => {
    const onChange = vi.fn()
    render(
      <SectionItemsField
        field={field({ maxItems: 2 })}
        value={[{ item_id: "s1", item_kind: "service", sort_order: 0 }]}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: /Add service/ }))
    await userEvent.click(screen.getByRole("button", { name: /Solar/ }))

    expect(onChange).toHaveBeenCalledWith([
      { item_id: "s1", item_kind: "service", sort_order: 0 },
      { item_id: "s2", item_kind: "service", sort_order: 1 },
    ])
  })

  it("offers no picker when there are no records to choose", () => {
    records.current = { ...records.current, service: [] }

    render(<SectionItemsField field={field()} value={[]} onChange={vi.fn()} id={ID} />)

    expect(screen.queryByRole("button", { name: /Add service/ })).not.toBeInTheDocument()
    expect(screen.getByText(/No services yet/)).toBeInTheDocument()
  })
})
