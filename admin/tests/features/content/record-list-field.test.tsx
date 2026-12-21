import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RecordListField } from "@/features/content/record-list-field"
import type {
  FieldDefinition,
  RecordListField as RecordListFieldDefinition,
} from "@/lib/types/fields"
import type { FormValue } from "@/lib/types/forms"

const ID = "content-edit-plans"

/** A stand-in renderer so the test reads the props the field hands down. */
function renderField(
  field: FieldDefinition,
  value: FormValue | undefined,
  onChange: (next: FormValue) => void,
  prefix: string,
) {
  return (
    <input
      aria-label={`${prefix} ${field.label}`}
      value={typeof value === "number" || typeof value === "string" ? String(value) : ""}
      onChange={(event) =>
        onChange(field.control === "number" ? Number(event.target.value) : event.target.value)
      }
    />
  )
}

const FIELDS: FieldDefinition[] = [
  { name: "name", label: "Name", control: "text" },
  { name: "price", label: "Price", control: "number", min: 5 },
]

function field(overrides: Partial<RecordListFieldDefinition> = {}): RecordListFieldDefinition {
  return {
    name: "plans",
    label: "Plans",
    control: "record-list",
    itemLabel: "plan",
    reorderable: true,
    fields: FIELDS,
    ...overrides,
  } as RecordListFieldDefinition
}

describe("RecordListField", () => {
  it("titles a row by its first text field, or by position", () => {
    render(
      <RecordListField
        field={field()}
        value={[{ name: "Starter", price: 10 }, {}]}
        onChange={vi.fn()}
        id={ID}
        renderField={renderField}
      />,
    )

    expect(screen.getByText("Starter")).toBeInTheDocument()
    expect(screen.getByText("plan 2")).toBeInTheDocument()
  })

  it("renders each nested field with a per-row prefix", () => {
    render(
      <RecordListField
        field={field()}
        value={[{ name: "Starter", price: 10 }]}
        onChange={vi.fn()}
        id={ID}
        renderField={renderField}
      />,
    )

    expect(screen.getByLabelText(`${ID}-0 Name`)).toHaveValue("Starter")
    expect(screen.getByLabelText(`${ID}-0 Price`)).toHaveValue("10")
  })

  it("updates one nested field without touching the rest of the row", async () => {
    const onChange = vi.fn()
    render(
      <RecordListField
        field={field()}
        value={[{ name: "Starter", price: 10 }]}
        onChange={onChange}
        id={ID}
        renderField={renderField}
      />,
    )

    await userEvent.type(screen.getByLabelText(`${ID}-0 Name`), "!")

    expect(onChange).toHaveBeenCalledWith([{ name: "Starter!", price: 10 }])
  })

  it("adds a row with the defaults its nested controls declare", async () => {
    const onChange = vi.fn()
    render(
      <RecordListField
        field={field()}
        value={[]}
        onChange={onChange}
        id={ID}
        renderField={renderField}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: /Add plan/ }))

    expect(onChange).toHaveBeenCalledWith([{ name: "", price: 5 }])
  })

  it("removes the clicked row", async () => {
    const onChange = vi.fn()
    render(
      <RecordListField
        field={field()}
        value={[{ name: "A" }, { name: "B" }]}
        onChange={onChange}
        id={ID}
        renderField={renderField}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Remove plan 1" }))

    expect(onChange).toHaveBeenCalledWith([{ name: "B" }])
  })

  it("moves a row up and down", async () => {
    const onChange = vi.fn()
    render(
      <RecordListField
        field={field()}
        value={[{ name: "A" }, { name: "B" }]}
        onChange={onChange}
        id={ID}
        renderField={renderField}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Move plan 2 up" }))
    expect(onChange).toHaveBeenLastCalledWith([{ name: "B" }, { name: "A" }])

    await userEvent.click(screen.getByRole("button", { name: "Move plan 1 down" }))
    expect(onChange).toHaveBeenLastCalledWith([{ name: "B" }, { name: "A" }])
  })

  it("disables reordering when the list is not reorderable", () => {
    render(
      <RecordListField
        field={field({ reorderable: false })}
        value={[{ name: "A" }, { name: "B" }]}
        onChange={vi.fn()}
        id={ID}
        renderField={renderField}
      />,
    )

    expect(screen.queryByRole("button", { name: /^Move/ })).not.toBeInTheDocument()
  })

  it("shows an empty state and enforces an exact item count", () => {
    const { rerender } = render(
      <RecordListField
        field={field({ exactItems: 2 })}
        value={[]}
        onChange={vi.fn()}
        id={ID}
        renderField={renderField}
      />,
    )

    expect(screen.getByText("No plan yet.")).toBeInTheDocument()
    expect(screen.getByText("0 of 2 · exactly 2")).toBeInTheDocument()

    rerender(
      <RecordListField
        field={field({ exactItems: 2 })}
        value={[{ name: "A" }, { name: "B" }]}
        onChange={vi.fn()}
        id={ID}
        renderField={renderField}
      />,
    )
    expect(screen.getByRole("button", { name: /Add plan/ })).toBeDisabled()
  })
})
