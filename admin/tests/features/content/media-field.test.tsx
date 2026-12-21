import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PickerRecords } from "@/lib/types/pickers"
import type { MediaField as MediaFieldDefinition } from "@/lib/types/fields"

const pickers = vi.hoisted(() => ({ current: {} as PickerRecords }))

vi.mock("@/components/providers/picker-records-provider", () => ({
  usePickerRecords: () => pickers.current,
}))

// The animated wrapper leaves exiting rows in the document under jsdom.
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

import { MediaField } from "@/features/content/media-field"

const ID = "content-edit-image"

function field(
  overrides: Partial<Omit<MediaFieldDefinition, "maxItems">> = {},
): MediaFieldDefinition {
  return { name: "image", label: "Hero image", control: "media", maxItems: 1, ...overrides }
}

beforeEach(() => {
  pickers.current = {
    service: [],
    project: [],
    proof_figure: [],
    testimonial: [],
    media: [
      { id: "m1", title: "hero.jpg", meta: "JPEG · 1600 × 900", group: "JPEG" },
      { id: "m2", title: "roof.png", meta: "PNG · 800 × 600", group: "PNG" },
    ],
  }
})

describe("MediaField", () => {
  it("invites a choice when nothing is selected", () => {
    render(<MediaField field={field()} value="" onChange={vi.fn()} id={ID} />)

    expect(screen.getByText("No image selected")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Choose image/ })).toBeInTheDocument()
  })

  it("shows the chosen file with its size", () => {
    render(<MediaField field={field()} value="m1" onChange={vi.fn()} id={ID} />)

    expect(screen.getByText("hero.jpg")).toBeInTheDocument()
    expect(screen.getByText("JPEG · 1600 × 900")).toBeInTheDocument()
  })

  it("falls back to the empty state for an id no longer in the library", () => {
    render(<MediaField field={field()} value="gone" onChange={vi.fn()} id={ID} />)

    expect(screen.getByText("No image selected")).toBeInTheDocument()
  })

  it("clears the selection", async () => {
    const onChange = vi.fn()
    render(<MediaField field={field()} value="m1" onChange={onChange} id={ID} />)

    await userEvent.click(screen.getByRole("button", { name: "Remove hero.jpg" }))

    expect(onChange).toHaveBeenCalledWith("")
  })

  it("picks a file through the dialog", async () => {
    const onChange = vi.fn()
    render(<MediaField field={field()} value="" onChange={onChange} id={ID} />)

    await userEvent.click(screen.getByRole("button", { name: /Choose image/ }))
    await userEvent.click(screen.getByRole("button", { name: /roof.png/ }))

    expect(onChange).toHaveBeenCalledWith("m2")
  })

  it("links to the media screen, where files are managed", () => {
    render(<MediaField field={field()} value="" onChange={vi.fn()} id={ID} />)

    expect(screen.getByRole("link", { name: "Manage media" })).toHaveAttribute("href", "/media")
  })

  it("shows the label and help from the definition", () => {
    render(
      <MediaField
        field={field({ help: "Used on the listing card." })}
        value=""
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByText("Hero image")).toBeInTheDocument()
    expect(screen.getByText("Used on the listing card.")).toBeInTheDocument()
  })
})
