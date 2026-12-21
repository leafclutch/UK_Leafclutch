import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { VersionSnapshotDialog } from "@/features/content/version-snapshot"
import type { ContentVersion } from "@/lib/api/types"
import type { FieldGroup } from "@/lib/types/fields"

const version: ContentVersion = {
  id: "v2",
  version_number: 2,
  created_at: "2026-12-03T09:30:00Z",
  created_by: { id: "u1", name: "Sandesh Thapa" },
  data: { collection: "faqs", question: "How long?", answer: "Six weeks." },
}

describe("VersionSnapshotDialog", () => {
  it("renders a read-only snapshot with back and close actions", async () => {
    const onBack = vi.fn()
    const onClose = vi.fn()

    render(
      <VersionSnapshotDialog
        version={version}
        previous={null}
        loading={false}
        error={null}
        groups={[]}
        idPrefix="test-version"
        onClose={onClose}
        onBack={onBack}
      />,
    )

    expect(screen.getByText("Version 2")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(onBack).toHaveBeenCalledOnce()

    const closeButtons = screen.getAllByRole("button", { name: "Close" })
    await userEvent.click(closeButtons[closeButtons.length - 1])
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("tabs a whole record, counts changes and filters to changed fields", async () => {
    const company: FieldGroup = {
      title: "Identity",
      fields: [
        { name: "legal_name", label: "Legal name", control: "text" },
        { name: "country", label: "Country", control: "text" },
      ],
    }
    const contact: FieldGroup = {
      title: "Details",
      fields: [{ name: "contact_email", label: "Contact email", control: "email" }],
    }
    const tabs = [
      { id: "company", title: "Company", groups: [company] },
      { id: "contact", title: "Contact", groups: [contact] },
    ]
    const previousVersion: ContentVersion = {
      ...version,
      id: "v1",
      version_number: 1,
    }
    const currentValues = {
      legal_name: "New name",
      country: "Nepal",
      contact_email: "new@example.com",
    }
    const previousValues = {
      legal_name: "Old name",
      country: "Nepal",
      contact_email: "new@example.com",
    }

    render(
      <VersionSnapshotDialog
        version={version}
        previous={previousVersion}
        loading={false}
        error={null}
        tabs={tabs}
        values={(entry) => (entry.id === "v2" ? currentValues : previousValues)}
        idPrefix="test-version"
        onClose={vi.fn()}
        onBack={vi.fn()}
        publishedVersionId="v2"
        embedded
      />,
    )

    expect(screen.getByText("Published")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: /Company/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByLabelText(/Legal name/)).toHaveValue("New name")
    expect(screen.getByLabelText(/Country/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Changes only" }))
    expect(screen.queryByLabelText(/Country/)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Legal name/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole("tab", { name: "Contact" }))
    expect(screen.getByText("No changes in Contact")).toBeInTheDocument()
    expect(screen.queryByLabelText(/Contact email/)).not.toBeInTheDocument()
  })
})
