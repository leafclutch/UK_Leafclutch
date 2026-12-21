import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PickerRecords } from "@/lib/types/pickers"
import type { RecordPickerField as RecordPickerFieldDefinition } from "@/lib/types/fields"

const pickers = vi.hoisted(() => ({ current: {} as PickerRecords }))

vi.mock("@/components/providers/picker-records-provider", () => ({
  usePickerRecords: () => pickers.current,
}))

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

import { RecordPickerField } from "@/features/content/record-picker-field"

const ID = "content-edit-service"

function field(overrides: Partial<RecordPickerFieldDefinition> = {}): RecordPickerFieldDefinition {
  return {
    name: "service_id",
    label: "Service",
    control: "record-picker",
    itemKind: "service",
    ...overrides,
  } as RecordPickerFieldDefinition
}

/** The trigger is labelled by its FieldFrame label, so query by that. */
function trigger(name: RegExp | string = /Service/) {
  return screen.getByRole("button", { name })
}

beforeEach(() => {
  pickers.current = {
    service: [{ id: "s1", title: "Roofing", meta: "Tiles", group: "Exterior" }],
    project: [{ id: "p1", title: "Leaf refit", meta: "", group: "Projects" }],
    proof_figure: [],
    testimonial: [],
    media: [],
  }
})

describe("RecordPickerField", () => {
  it("prompts for a record when nothing is chosen", () => {
    render(<RecordPickerField field={field()} value="" onChange={vi.fn()} id={ID} />)

    expect(trigger()).toBeEnabled()
    expect(trigger()).toHaveTextContent("Choose a record")
  })

  it("shows the chosen record's title on the trigger", () => {
    render(<RecordPickerField field={field()} value="s1" onChange={vi.fn()} id={ID} />)

    expect(trigger()).toHaveTextContent("Roofing")
  })

  it("falls back to the prompt when the id is no longer offered", () => {
    render(<RecordPickerField field={field()} value="gone" onChange={vi.fn()} id={ID} />)

    expect(trigger()).toHaveTextContent("Choose a record")
  })

  it("disables the control when there is nothing to choose", () => {
    pickers.current = { ...pickers.current, service: [] }

    render(<RecordPickerField field={field()} value="" onChange={vi.fn()} id={ID} />)

    expect(trigger()).toBeDisabled()
    expect(trigger()).toHaveTextContent("No records yet")
  })

  it("reads the records for the field's own kind", () => {
    render(
      <RecordPickerField
        field={field({ name: "project_id", label: "Project", itemKind: "project" })}
        value="p1"
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(trigger(/Project/)).toHaveTextContent("Leaf refit")
  })

  it("reports the picked record id", async () => {
    const onChange = vi.fn()
    render(<RecordPickerField field={field()} value="" onChange={onChange} id={ID} />)

    await userEvent.click(trigger())
    await userEvent.click(screen.getByRole("button", { name: /Roofing/ }))

    expect(onChange).toHaveBeenCalledWith("s1")
  })

  it("links to the screen that owns the records", () => {
    render(<RecordPickerField field={field()} value="" onChange={vi.fn()} id={ID} />)

    expect(screen.getByRole("link", { name: /Manage in/ })).toBeInTheDocument()
  })
})
