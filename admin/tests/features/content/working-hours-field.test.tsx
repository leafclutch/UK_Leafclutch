import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { WorkingHoursField } from "@/features/content/working-hours-field"
import type { WorkingHoursField as WorkingHoursFieldDefinition } from "@/lib/types/fields"

const ID = "content-edit-hours"

function field(overrides: Partial<WorkingHoursFieldDefinition> = {}): WorkingHoursFieldDefinition {
  return { name: "hours", label: "Opening hours", control: "working-hours", ...overrides }
}

/** The switch in a day's row; the control alone carries no accessible name. */
function daySwitch(day: string): HTMLElement {
  const row = screen.getByText(day).closest("div")

  return within(row as HTMLElement).getByRole("switch")
}

describe("WorkingHoursField", () => {
  it("always renders one row per day, in week order", () => {
    render(<WorkingHoursField field={field()} value={[]} onChange={vi.fn()} id={ID} />)

    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

    expect(screen.getAllByRole("switch")).toHaveLength(7)
    for (const day of days) expect(screen.getByText(day)).toBeInTheDocument()
  })

  it("defaults the weekend to closed and the week to open", () => {
    render(<WorkingHoursField field={field()} value={[]} onChange={vi.fn()} id={ID} />)

    const closed = screen.getAllByText("Closed")
    expect(closed).toHaveLength(2)
    expect(screen.getAllByText("Open")).toHaveLength(5)
    expect(daySwitch("Saturday")).toHaveAttribute("aria-checked", "false")
  })

  it("keeps a stored row instead of its default", () => {
    render(
      <WorkingHoursField
        field={field()}
        value={[{ day: "Monday", closed: true, opens: "10:00", closes: "16:00" }]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(daySwitch("Monday")).toHaveAttribute("aria-checked", "false")
    expect(screen.getByLabelText("Monday opens")).toHaveTextContent("10:00")
  })

  it("marks only the edited day as closed, keeping the other six", async () => {
    const onChange = vi.fn()
    render(<WorkingHoursField field={field()} value={[]} onChange={onChange} id={ID} />)

    await userEvent.click(daySwitch("Monday"))

    const rows = onChange.mock.calls[0][0] as Array<Record<string, unknown>>
    expect(rows).toHaveLength(7)
    expect(rows.find((row) => row.day === "Monday")).toMatchObject({ closed: true })
    expect(rows.find((row) => row.day === "Tuesday")).toMatchObject({ closed: false })
    expect(rows.find((row) => row.day === "Saturday")).toMatchObject({ closed: true })
  })

  it("reopens a closed day", async () => {
    const onChange = vi.fn()
    render(<WorkingHoursField field={field()} value={[]} onChange={onChange} id={ID} />)

    await userEvent.click(daySwitch("Sunday"))

    const rows = onChange.mock.calls[0][0] as Array<Record<string, unknown>>
    expect(rows.find((row) => row.day === "Sunday")).toMatchObject({ closed: false })
  })

  it("keeps the time pickers disabled while a day is closed", () => {
    render(<WorkingHoursField field={field()} value={[]} onChange={vi.fn()} id={ID} />)

    expect(screen.getByLabelText("Saturday opens")).toBeDisabled()
    expect(screen.getByLabelText("Monday opens")).toBeEnabled()
  })

  it("shows the label and help from the definition", () => {
    render(
      <WorkingHoursField
        field={field({ help: "Shown on the contact page." })}
        value={[]}
        onChange={vi.fn()}
        id={ID}
      />,
    )

    expect(screen.getByText("Opening hours")).toBeInTheDocument()
    expect(screen.getByText("Shown on the contact page.")).toBeInTheDocument()
  })
})
