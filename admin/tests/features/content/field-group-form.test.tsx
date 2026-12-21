import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { FieldGroupForm } from "@/features/content/field-group-form"
import type { FieldGroup } from "@/lib/types/fields"

const GROUPS: FieldGroup[] = [
  {
    title: "Basics",
    description: "What the record is called.",
    fields: [
      { name: "title", label: "Title", control: "text" },
      { name: "seo.title", label: "SEO title", control: "text" },
    ],
  },
  {
    title: "Notes",
    fields: [{ name: "note", label: "Internal note", control: "textarea" }],
  },
] as FieldGroup[]

const PREFIX = "content-edit"

describe("rendering the groups", () => {
  it("shows every group with its description", () => {
    render(<FieldGroupForm groups={GROUPS} values={{}} idPrefix={PREFIX} onChange={vi.fn()} />)

    expect(screen.getByRole("heading", { name: "Basics" })).toBeInTheDocument()
    expect(screen.getByText("What the record is called.")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Notes" })).toBeInTheDocument()
  })

  it("reads each field by its dotted path", () => {
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf refit", seo: { title: "Roofing in Leeds" } }}
        idPrefix={PREFIX}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText("Title")).toHaveValue("Leaf refit")
    expect(screen.getByLabelText("SEO title")).toHaveValue("Roofing in Leeds")
  })

  it("writes an edit back through its dotted path without dropping siblings", async () => {
    const onChange = vi.fn()
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf", seo: { title: "Old", description: "Keep me" } }}
        idPrefix={PREFIX}
        onChange={onChange}
      />,
    )

    await userEvent.type(screen.getByLabelText("SEO title"), "!")

    expect(onChange).toHaveBeenCalledWith({
      title: "Leaf",
      seo: { title: "Old!", description: "Keep me" },
    })
  })

  it("writes a top-level edit into a flat value", async () => {
    const onChange = vi.fn()
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf" }}
        idPrefix={PREFIX}
        onChange={onChange}
      />,
    )

    await userEvent.type(screen.getByLabelText("Title"), "!")

    expect(onChange).toHaveBeenCalledWith({ title: "Leaf!" })
  })
})

describe("version comparison", () => {
  it("tints a changed field, showing the previous value struck through", () => {
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf refit" }}
        previousValues={{ title: "Roof refit" }}
        idPrefix={PREFIX}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByText("Roof refit")).toBeInTheDocument()
    expect(screen.getByText("Updated in this version")).toBeInTheDocument()
  })

  it("names an added field", () => {
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf", seo: { title: "New" } }}
        previousValues={{ title: "Leaf" }}
        idPrefix={PREFIX}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByText("Added in this version")).toBeInTheDocument()
  })

  it("names a removed field and shows the old value in the control", () => {
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{}}
        previousValues={{ title: "Old title" }}
        idPrefix={PREFIX}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByText("Removed in this version")).toBeInTheDocument()
    expect(screen.getByLabelText("Title")).toHaveValue("Old title")
  })

  it("leaves an unchanged field unmarked", () => {
    render(
      <FieldGroupForm
        groups={GROUPS}
        values={{ title: "Leaf" }}
        previousValues={{ title: "Leaf" }}
        idPrefix={PREFIX}
        onChange={vi.fn()}
      />,
    )

    expect(screen.queryByText(/in this version/)).not.toBeInTheDocument()
    expect(screen.queryByText("Removed in this version")).not.toBeInTheDocument()
  })
})
