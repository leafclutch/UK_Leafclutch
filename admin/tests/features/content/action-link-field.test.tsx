import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ActionLinkField } from "@/features/content/action-link-field"
import type { ActionLinkField as ActionLinkFieldDefinition } from "@/lib/types/fields"

const ID = "content-edit-cta"

function field(overrides: Partial<ActionLinkFieldDefinition> = {}): ActionLinkFieldDefinition {
  return { name: "cta", label: "Call to action", control: "action-link", ...overrides }
}

describe("ActionLinkField", () => {
  it("opens the inputs without storing an empty pair", async () => {
    const onChange = vi.fn()
    render(<ActionLinkField field={field()} value={null} onChange={onChange} id={ID} />)

    expect(screen.getByText("No button on this section.")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: /Add button/ }))

    expect(screen.getByLabelText("Label")).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it("stores the link once a field is typed", async () => {
    const onChange = vi.fn()
    render(<ActionLinkField field={field()} value={null} onChange={onChange} id={ID} />)

    await userEvent.click(screen.getByRole("button", { name: /Add button/ }))
    await userEvent.type(screen.getByLabelText("Label"), "G")

    expect(onChange).toHaveBeenLastCalledWith({ label: "G", href: "" })
  })

  it("clears the pair to null when both fields are emptied", async () => {
    const onChange = vi.fn()
    render(
      <ActionLinkField
        field={field()}
        value={{ label: "Go", href: "" }}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.clear(screen.getByLabelText("Label"))

    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it("treats a missing or non-object value as no button", () => {
    render(<ActionLinkField field={field()} value="nonsense" onChange={vi.fn()} id={ID} />)

    expect(screen.getByRole("button", { name: /Add button/ })).toBeInTheDocument()
  })

  it("shows the stored label and target", () => {
    render(
      <ActionLinkField
        field={field()}
        value={{ label: "Get a quote", href: "/contact" }}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByLabelText("Label")).toHaveValue("Get a quote")
    expect(screen.getByLabelText("Target")).toHaveValue("/contact")
  })

  it("edits the label without dropping the target", async () => {
    const onChange = vi.fn()
    render(
      <ActionLinkField
        field={field()}
        value={{ label: "Quote", href: "/contact" }}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.type(screen.getByLabelText("Label"), "!")

    expect(onChange).toHaveBeenCalledWith({ label: "Quote!", href: "/contact" })
  })

  it("edits the target without dropping the label", async () => {
    const onChange = vi.fn()
    render(
      <ActionLinkField
        field={field()}
        value={{ label: "Quote", href: "/contact" }}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.type(screen.getByLabelText("Target"), "/")

    expect(onChange).toHaveBeenCalledWith({ label: "Quote", href: "/contact/" })
  })

  it("uses the target placeholder from the definition", () => {
    render(
      <ActionLinkField
        field={field({ hrefPlaceholder: "/contact-us" })}
        value={{ label: "Quote", href: "" }}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByLabelText("Target")).toHaveAttribute("placeholder", "/contact-us")
  })

  it("only offers removal when the link is optional", async () => {
    const { rerender } = render(
      <ActionLinkField
        field={field()}
        value={{ label: "Quote", href: "/contact" }}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.queryByRole("button", { name: /Remove button/ })).not.toBeInTheDocument()

    const onChange = vi.fn()
    rerender(
      <ActionLinkField
        field={field({ optional: true })}
        value={{ label: "Quote", href: "/contact" }}
        onChange={onChange}
        id={ID}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: /Remove button/ }))

    expect(onChange).toHaveBeenCalledWith(null)
  })
})
