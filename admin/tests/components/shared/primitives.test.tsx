import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { Chip } from "@/components/shared/chip"
import { DetailRow, DetailRows, DetailSection, DetailWell } from "@/components/shared/detail-panel"
import { EmptyState } from "@/components/shared/empty-state"
import { ErrorState } from "@/components/shared/error-state"
import { InlineAlert } from "@/components/shared/inline-alert"
import { PageHeader } from "@/components/shared/page-header"
import { RecordCard } from "@/components/shared/record-card"
import { SearchInput } from "@/components/shared/search-input"

import { Inbox } from "lucide-react"

describe("PageHeader", () => {
  it("shows the title, description, badge and meta", () => {
    render(
      <PageHeader
        title="Projects"
        description="Case studies the site can show."
        badge="Published"
        meta="12 records"
      />,
    )

    expect(screen.getByRole("heading", { level: 1, name: "Projects" })).toBeInTheDocument()
    expect(screen.getByText("Case studies the site can show.")).toBeInTheDocument()
    expect(screen.getByText("Published")).toBeInTheDocument()
    expect(screen.getByText("12 records")).toBeInTheDocument()
  })

  it("renders the action and footer slots only when given", () => {
    const { rerender } = render(<PageHeader title="Media" />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()

    rerender(
      <PageHeader
        title="Media"
        actions={<button type="button">Upload</button>}
        footer={<span>Revision 4</span>}
      />,
    )

    expect(screen.getByRole("button", { name: "Upload" })).toBeInTheDocument()
    expect(screen.getByText("Revision 4")).toBeInTheDocument()
  })
})

describe("EmptyState", () => {
  it("names the state and offers the next step", () => {
    render(
      <EmptyState
        title="No projects yet"
        description="Create the first one."
        action={<button type="button">New project</button>}
      />,
    )

    expect(screen.getByText("No projects yet")).toBeInTheDocument()
    expect(screen.getByText("Create the first one.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "New project" })).toBeInTheDocument()
  })

  it("falls back to an inbox icon", () => {
    const { container } = render(<EmptyState title="Nothing here" />)

    expect(container.querySelector("svg")).toBeInTheDocument()
  })
})

describe("ErrorState", () => {
  it("announces itself and carries the reference", () => {
    render(
      <ErrorState
        title="Something went wrong"
        description="The request could not be completed."
        reference="req-123"
      />,
    )

    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument()
    expect(screen.getByText("Reference: req-123")).toBeInTheDocument()
  })

  it("omits the reference line when there is none", () => {
    render(<ErrorState title="No access" description="Your role does not allow this." />)

    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument()
  })
})

describe("InlineAlert", () => {
  it("announces an error immediately", () => {
    render(<InlineAlert tone="danger">That code was not accepted.</InlineAlert>)

    expect(screen.getByRole("alert")).toHaveTextContent("That code was not accepted.")
  })

  it("treats anything else as a polite status", () => {
    render(<InlineAlert tone="info">Saved.</InlineAlert>)

    expect(screen.getByRole("status")).toHaveTextContent("Saved.")
  })
})

describe("Chip", () => {
  it("shows its label and an optional dot", () => {
    const { container } = render(
      <Chip tone="success" dot>
        Active
      </Chip>,
    )

    expect(screen.getByText("Active")).toBeInTheDocument()
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument()
  })
})

describe("RecordCard", () => {
  it("links the title so the footer can hold real buttons", () => {
    render(
      <RecordCard
        href="/projects/p1"
        title="Leaf refit"
        meta="Roofing · Cheaper heat"
        icon={Inbox}
        chips={<span>Published</span>}
        footer={<button type="button">Open</button>}
      />,
    )

    expect(screen.getByRole("link", { name: "Leaf refit" })).toHaveAttribute("href", "/projects/p1")
    expect(screen.getByText("Roofing · Cheaper heat")).toBeInTheDocument()
    expect(screen.getByText("Published")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument()
  })
})

describe("SearchInput", () => {
  it("labels the field and hints the shortcut while empty", () => {
    render(<SearchInput value="" onChange={() => {}} label="Search projects" />)

    const input = screen.getByLabelText("Search projects")
    expect(input).toHaveAttribute("aria-keyshortcuts", "/ Shift+K")
    expect(input).toHaveAttribute("data-page-search")
    expect(screen.getByText("/")).toBeInTheDocument()
  })

  it("hides the shortcut hint once there is a query", () => {
    render(<SearchInput value="leaf" onChange={() => {}} label="Search projects" />)

    expect(screen.queryByText("/")).not.toBeInTheDocument()
  })
})

describe("detail panel blocks", () => {
  it("titles a section and lays out label and value rows", () => {
    render(
      <DetailSection title="Overview">
        <DetailRows>
          <DetailRow label="Type">Image</DetailRow>
        </DetailRows>
      </DetailSection>,
    )

    expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument()
    expect(screen.getByText("Type")).toBeInTheDocument()
    expect(screen.getByText("Image")).toBeInTheDocument()
  })

  it("holds prose in a well", () => {
    render(<DetailWell>The client asked for a cheaper heat pump.</DetailWell>)

    expect(screen.getByText(/cheaper heat pump/)).toBeInTheDocument()
  })
})
