import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ShieldUser, User } from "lucide-react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PickerRecords } from "@/lib/types/pickers"
import type { FieldDefinition } from "@/lib/types/fields"

/** Props each mocked child received; the renderer's contract is the props it passes. */
const seen = vi.hoisted(() => ({
  date: [] as Record<string, unknown>[],
  select: [] as Record<string, unknown>[],
  child: {} as Record<string, Record<string, unknown>[]>,
}))

function captureChild(name: string) {
  seen.child[name] = []

  return (props: Record<string, unknown>) => {
    seen.child[name].push(props)

    return null
  }
}

vi.mock("@/components/shared/date-picker", () => ({
  DatePicker: (props: Record<string, unknown>) => {
    seen.date.push(props)

    return null
  },
}))

vi.mock("@/components/ui/select", () => ({
  Select: (props: Record<string, unknown>) => {
    seen.select.push(props)

    return null
  },
  SelectContent: () => null,
  SelectItem: () => null,
  SelectTrigger: () => null,
  SelectValue: () => null,
}))

vi.mock("@/features/content/action-link-field", () => ({
  ActionLinkField: captureChild("action-link"),
}))
vi.mock("@/features/content/media-field", () => ({ MediaField: captureChild("media") }))
vi.mock("@/features/content/record-picker-field", () => ({
  RecordPickerField: captureChild("record-picker"),
}))
vi.mock("@/features/content/record-list-field", () => ({
  RecordListField: captureChild("record-list"),
}))
vi.mock("@/features/content/section-items-field", () => ({
  SectionItemsField: captureChild("section-items"),
}))
vi.mock("@/features/content/string-list-field", () => ({
  StringListField: captureChild("string-list"),
}))
vi.mock("@/features/content/working-hours-field", () => ({
  WorkingHoursField: captureChild("working-hours"),
}))

const pickers = vi.hoisted(() => ({ current: {} as PickerRecords }))

vi.mock("@/components/providers/picker-records-provider", () => ({
  usePickerRecords: () => pickers.current,
}))

import { FieldRenderer } from "@/features/content/field-renderer"

const ID_PREFIX = "content-edit"

function text(overrides: Partial<FieldDefinition> = {}): FieldDefinition {
  return { name: "title", label: "Title", control: "text", ...overrides } as FieldDefinition
}

beforeEach(() => {
  seen.date.length = 0
  seen.select.length = 0
  for (const key of Object.keys(seen.child)) seen.child[key].length = 0

  pickers.current = {
    service: [{ id: "s1", title: "Roofing", meta: "", group: "Exterior" }],
    project: [],
    proof_figure: [],
    testimonial: [],
    media: [],
  }
})

describe("text-like controls", () => {
  it("labels the input and passes the value through", () => {
    render(
      <FieldRenderer field={text()} value="Leaf refit" onChange={vi.fn()} idPrefix={ID_PREFIX} />,
    )

    const input = screen.getByLabelText("Title")
    expect(input).toHaveValue("Leaf refit")
    expect(input).toHaveAttribute("id", `${ID_PREFIX}-title`)
  })

  it("reports a text edit as a string", async () => {
    const onChange = vi.fn()
    render(<FieldRenderer field={text()} value="" onChange={onChange} idPrefix={ID_PREFIX} />)

    await userEvent.type(screen.getByLabelText("Title"), "R")

    expect(onChange).toHaveBeenLastCalledWith("R")
  })

  it("marks a required field and points at the help and counter", () => {
    render(
      <FieldRenderer
        field={text({
          required: true,
          help: "Shown on the card",
          maxLength: 60,
          requiredAtPublish: true,
        })}
        value="Leaf"
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    const input = screen.getByLabelText(/Title/)
    expect(input).toBeRequired()
    expect(input).toHaveAttribute(
      "aria-describedby",
      `${ID_PREFIX}-title-help ${ID_PREFIX}-title-count`,
    )
    expect(screen.getByText("Shown on the card")).toBeInTheDocument()
    expect(screen.getByText("4/60")).toBeInTheDocument()
    expect(screen.getByText("Required to publish")).toBeInTheDocument()
  })

  it("uses the control as the input type", () => {
    const { rerender } = render(
      <FieldRenderer
        field={text({ name: "email", label: "Email", control: "email" })}
        value=""
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email")

    rerender(
      <FieldRenderer
        field={text({ name: "site", label: "Site", control: "url" })}
        value=""
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )
    expect(screen.getByLabelText("Site")).toHaveAttribute("type", "url")
  })

  it("coerces a number field to a number, and keeps an empty value empty", async () => {
    const onChange = vi.fn()
    render(
      <FieldRenderer
        field={text({ name: "weight", label: "Weight", control: "number", min: 0 })}
        value={3}
        onChange={onChange}
        idPrefix={ID_PREFIX}
      />,
    )

    const input = screen.getByLabelText("Weight")
    expect(input).toHaveValue(3)
    expect(input).toHaveAttribute("min", "0")

    await userEvent.clear(input)
    expect(onChange).toHaveBeenLastCalledWith("")
  })

  it("renders a textarea with its rows", async () => {
    const onChange = vi.fn()
    render(
      <FieldRenderer
        field={text({ name: "summary", label: "Summary", control: "textarea", rows: 5 })}
        value="Line"
        onChange={onChange}
        idPrefix={ID_PREFIX}
      />,
    )

    const textarea = screen.getByLabelText("Summary")
    expect(textarea).toHaveAttribute("rows", "5")

    await userEvent.type(textarea, "!")
    expect(onChange).toHaveBeenLastCalledWith("Line!")
  })

  it("passes the date control to the picker with its wiring", () => {
    render(
      <FieldRenderer
        field={text({
          name: "published_on",
          label: "Published",
          control: "date",
          placeholder: "Pick a date",
          required: true,
        })}
        value="2026-12-03"
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByText(/Published/).closest("label")).toHaveAttribute(
      "for",
      `${ID_PREFIX}-published_on`,
    )
    expect(seen.date[0]).toMatchObject({
      id: `${ID_PREFIX}-published_on`,
      value: "2026-12-03",
      placeholder: "Pick a date",
      required: true,
      disabled: undefined,
    })
  })

  it("marks a read-only field disabled", () => {
    render(
      <FieldRenderer
        field={text({ readOnly: true })}
        value="Fixed"
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByLabelText("Title")).toHaveAttribute("readonly")
  })
})

describe("selection and read-only controls", () => {
  it("renders a choice as tiled roles and lists only the selected one's permissions", async () => {
    const onChange = vi.fn()
    const field = text({
      name: "role",
      label: "Role",
      control: "choice",
      options: [
        {
          value: "Admin",
          label: "Admin",
          icon: ShieldUser,
          details: ["Publish and approve work", "Read the audit log"],
        },
        { value: "Editor", label: "Editor", icon: User, details: ["Edit drafts and upload media"] },
      ],
    }) as FieldDefinition

    render(<FieldRenderer field={field} value="Editor" onChange={onChange} idPrefix={ID_PREFIX} />)

    expect(screen.getByRole("radiogroup", { name: "Role" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Admin" })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: "Editor" })).toBeChecked()
    expect(screen.getByText("Editor can:")).toBeInTheDocument()
    expect(screen.getByText("Edit drafts and upload media")).toBeInTheDocument()
    expect(screen.queryByText("Publish and approve work")).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("radio", { name: "Admin" }))
    expect(onChange).toHaveBeenCalledWith("Admin")
  })

  it("gives the select its options and normalises an empty choice to an empty string", () => {
    const onChange = vi.fn()
    const field = text({
      name: "status",
      label: "Status",
      control: "select",
      options: [
        { value: "a", label: "Active" },
        { value: "b", label: "Paused" },
      ],
    }) as FieldDefinition

    render(
      <FieldRenderer field={field} value={undefined} onChange={onChange} idPrefix={ID_PREFIX} />,
    )

    expect(seen.select[0]).toMatchObject({ value: null })
    ;(seen.select[0].onValueChange as (value: string | null) => void)(null)
    ;(seen.select[0].onValueChange as (value: string | null) => void)("b")

    expect(onChange).toHaveBeenNthCalledWith(1, "")
    expect(onChange).toHaveBeenNthCalledWith(2, "b")
  })

  it("renders a fixed text as a labelled group", () => {
    render(
      <FieldRenderer
        field={
          text({
            name: "slug",
            label: "Slug",
            control: "fixed-text",
            value: "/services/roofing",
          }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByRole("group", { name: "Slug" })).toHaveTextContent("/services/roofing")
  })

  it("renders a fixed link with its target", () => {
    render(
      <FieldRenderer
        field={
          text({
            name: "href",
            label: "Target",
            control: "fixed-link",
            href: "/projects",
          }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    const group = screen.getByRole("group", { name: "Target" })
    expect(group).toHaveTextContent("/projects")
    expect(group).toHaveTextContent("Fixed")
  })

  it("renders a note with its link", () => {
    render(
      <FieldRenderer
        field={
          text({
            name: "about",
            label: "About services",
            control: "note",
            text: "Services are edited on their own screen.",
            link: { href: "/services", label: "Go to services" },
          }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByText("Services are edited on their own screen.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Go to services" })).toHaveAttribute(
      "href",
      "/services",
    )
  })

  it("lists the published service titles from the picker records", () => {
    const { unmount } = render(
      <FieldRenderer
        field={
          text({
            name: "titles",
            label: "Published services",
            control: "read-only-list",
            source: "published_service_titles",
          }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByRole("group", { name: "Published services" })).toHaveTextContent("Roofing")

    unmount()

    // With no published services the list says so rather than rendering empty chips.
    pickers.current = { ...pickers.current, service: [] }
    render(
      <FieldRenderer
        field={
          text({
            name: "titles",
            label: "Published services",
            control: "read-only-list",
            source: "published_service_titles",
          }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )
    expect(screen.getByText("Nothing to show yet.")).toBeInTheDocument()
  })

  it("explains that a media list is edited elsewhere", () => {
    render(
      <FieldRenderer
        field={
          text({ name: "gallery", label: "Gallery", control: "media-list" }) as FieldDefinition
        }
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByText(/edited on the Media screen/i)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Manage media" })).toHaveAttribute("href", "/media")
  })

  it("states that block editing is not built yet", () => {
    render(
      <FieldRenderer
        field={text({ name: "body", label: "Body", control: "block-list" }) as FieldDefinition}
        value={undefined}
        onChange={vi.fn()}
        idPrefix={ID_PREFIX}
      />,
    )

    expect(screen.getByText(/Block editing arrives/i)).toBeInTheDocument()
  })
})

describe("switch and toggle controls", () => {
  it("shows the switch state and reports a flip", async () => {
    const onChange = vi.fn()
    render(
      <FieldRenderer
        field={
          text({
            name: "featured",
            label: "Featured",
            control: "switch",
            defaultValue: true,
          }) as FieldDefinition
        }
        value={undefined}
        onChange={onChange}
        idPrefix={ID_PREFIX}
      />,
    )

    const control = screen.getByRole("switch")
    expect(control).toHaveAttribute("aria-checked", "true")
    expect(screen.getByText("On")).toBeInTheDocument()

    await userEvent.click(control)
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it("labels the switch state and inverts a disabled-style flag", async () => {
    const onChange = vi.fn()
    const field = text({
      name: "disabled",
      label: "Account access",
      control: "switch",
      invert: true,
      onLabel: "Active",
      offLabel: "Disabled",
    }) as FieldDefinition

    render(<FieldRenderer field={field} value={false} onChange={onChange} idPrefix={ID_PREFIX} />)

    const control = screen.getByRole("switch", { name: "Account access" })
    expect(control).toHaveAttribute("aria-checked", "true")
    expect(screen.getByText("Active")).toBeInTheDocument()

    await userEvent.click(control)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it("maps a toggle to its on and off values and names the public-site effect", async () => {
    const onChange = vi.fn()
    const field = text({
      name: "visible",
      label: "Visible",
      control: "toggle",
      off: { value: "hidden", label: "Hidden" },
      on: { value: "visible", label: "Visible" },
    }) as FieldDefinition

    render(<FieldRenderer field={field} value="visible" onChange={onChange} idPrefix={ID_PREFIX} />)

    expect(screen.getByText(/will be visible on the public site/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole("switch"))
    expect(onChange).toHaveBeenCalledWith("hidden")
  })
})

describe("composite controls are wired with their inputs", () => {
  const cases: Array<[string, FieldDefinition]> = [
    [
      "string-list",
      { name: "bullets", label: "Bullets", control: "string-list" } as FieldDefinition,
    ],
    [
      "working-hours",
      { name: "hours", label: "Hours", control: "working-hours" } as FieldDefinition,
    ],
    [
      "section-items",
      {
        name: "items",
        label: "Items",
        control: "section-items",
        itemKind: "service",
      } as FieldDefinition,
    ],
    [
      "record-list",
      {
        name: "plans",
        label: "Plans",
        control: "record-list",
        itemLabel: "plan",
        fields: [{ name: "name", label: "Name", control: "text" }],
      } as FieldDefinition,
    ],
    ["media", { name: "image", label: "Image", control: "media" } as FieldDefinition],
    [
      "record-picker",
      { name: "category", label: "Category", control: "record-picker" } as FieldDefinition,
    ],
    [
      "action-link",
      { name: "cta", label: "Call to action", control: "action-link" } as FieldDefinition,
    ],
  ]

  it.each(cases)("passes id, value and onChange to %s", (key, field) => {
    const onChange = vi.fn()
    render(<FieldRenderer field={field} value={"seed"} onChange={onChange} idPrefix={ID_PREFIX} />)

    const props = seen.child[key][0]
    expect(props).toBeDefined()
    expect(props.id).toBe(`${ID_PREFIX}-${field.name}`)
    expect(props.value).toBe("seed")

    ;(props.onChange as (value: unknown) => void)("next")
    expect(onChange).toHaveBeenCalledWith("next")
  })
})
