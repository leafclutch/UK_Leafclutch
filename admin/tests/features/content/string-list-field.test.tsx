import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { StringListField } from "@/features/content/string-list-field"
import type { StringListField as StringListFieldDefinition } from "@/lib/types/fields"

const ID = "content-edit-bullets"

function field(overrides: Partial<StringListFieldDefinition> = {}): StringListFieldDefinition {
  return {
    name: "bullets",
    label: "Bullets",
    control: "string-list",
    itemLabel: "Bullet",
    ...overrides,
  }
}

describe("StringListField", () => {
  it("renders one labelled input per item", () => {
    render(
      <StringListField field={field()} value={["First", "Second"]} onChange={vi.fn()} id={ID} />,
    )

    expect(screen.getByLabelText("Bullet 1")).toHaveValue("First")
    expect(screen.getByLabelText("Bullet 2")).toHaveValue("Second")
  })

  it("treats a non-array value as empty", () => {
    render(<StringListField field={field()} value="nope" onChange={vi.fn()} id={ID} />)

    expect(screen.queryByLabelText("Bullet 1")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /add bullet/i })).toBeInTheDocument()
  })

  it("edits one item without touching the others", async () => {
    const onChange = vi.fn()
    render(
      <StringListField field={field()} value={["First", "Second"]} onChange={onChange} id={ID} />,
    )

    await userEvent.type(screen.getByLabelText("Bullet 2"), "!")

    expect(onChange).toHaveBeenCalledWith(["First", "Second!"])
  })

  it("adds an empty item", async () => {
    const onChange = vi.fn()
    render(<StringListField field={field()} value={["First"]} onChange={onChange} id={ID} />)

    await userEvent.click(screen.getByRole("button", { name: /add bullet/i }))

    expect(onChange).toHaveBeenCalledWith(["First", ""])
  })

  it("removes the item at the clicked row", async () => {
    const onChange = vi.fn()
    render(
      <StringListField field={field()} value={["First", "Second"]} onChange={onChange} id={ID} />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Remove bullet 1" }))

    expect(onChange).toHaveBeenCalledWith(["Second"])
  })

  it("blocks removal at the minimum item count", () => {
    render(
      <StringListField
        field={field({ minItems: 1 })}
        value={["Only"]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByRole("button", { name: "Remove bullet 1" })).toBeDisabled()
  })

  it("blocks adding at the maximum and shows the count", () => {
    render(
      <StringListField
        field={field({ maxItems: 2, addLabel: "Add a bullet" })}
        value={["One", "Two"]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByRole("button", { name: "Add a bullet" })).toBeDisabled()
    expect(screen.getByText("2 of 2")).toBeInTheDocument()
  })
})
