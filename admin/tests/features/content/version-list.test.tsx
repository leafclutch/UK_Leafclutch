import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { ContentVersionSummary } from "@/lib/api/types"

import { VersionList } from "@/features/content/version-list"

function version(n: number, overrides: Partial<ContentVersionSummary> = {}): ContentVersionSummary {
  return {
    id: `v${n}`,
    version_number: n,
    created_at: "2026-12-03T09:30:00Z",
    created_by: { id: "u1", name: "Sandesh Thapa" },
    ...overrides,
  } as ContentVersionSummary
}

function props(overrides: Partial<React.ComponentProps<typeof VersionList>> = {}) {
  return {
    versions: [version(3), version(2), version(1)],
    loading: false,
    error: null,
    publishedVersionId: "v3",
    draftVersionId: "v2",
    canRestore: true,
    pending: false,
    onRestore: vi.fn(),
    onView: vi.fn(),
    reduceMotion: null,
    ...overrides,
  }
}

describe("VersionList", () => {
  it("shows a loading state instead of the list", () => {
    render(<VersionList {...props({ loading: true })} />)

    expect(screen.getByText("Loading versions…")).toBeInTheDocument()
    expect(screen.queryByText("Version 3")).not.toBeInTheDocument()
  })

  it("shows the error it was given", () => {
    render(<VersionList {...props({ error: "Could not load versions." })} />)

    expect(screen.getByText("Could not load versions.")).toBeInTheDocument()
  })

  it("explains that no version has been saved", () => {
    render(<VersionList {...props({ versions: [], publishedVersionId: null })} />)

    expect(screen.getByText("No saved versions yet")).toBeInTheDocument()
    expect(screen.getByText(/Saving a draft creates the first version/)).toBeInTheDocument()
  })

  it("lists every version with its author and marks the live one", () => {
    render(<VersionList {...props()} />)

    expect(screen.getByText("Version 3")).toBeInTheDocument()
    expect(screen.getByText("Live")).toBeInTheDocument()
    expect(screen.getAllByText(/Sandesh Thapa/)).toHaveLength(3)
  })

  it("labels an anonymous author as unknown", () => {
    render(
      <VersionList
        {...props({ versions: [version(1, { created_by: null })], publishedVersionId: null })}
      />,
    )

    expect(screen.getByText(/Unknown/)).toBeInTheDocument()
  })

  it("marks the current draft as the working copy", () => {
    render(<VersionList {...props()} />)

    expect(screen.getByText("Working copy")).toBeInTheDocument()
  })

  it("does not mark the live version as a working copy", () => {
    render(<VersionList {...props({ draftVersionId: "v3" })} />)

    expect(screen.queryByText("Working copy")).not.toBeInTheDocument()
  })

  it("only offers restore for versions older than the live one", async () => {
    const onRestore = vi.fn()
    render(<VersionList {...props({ onRestore })} />)

    // v3 is live, v2 and v1 are older, so exactly two restores are offered.
    const restores = screen.getAllByRole("button", { name: /Restore/ })
    expect(restores).toHaveLength(2)

    await userEvent.click(restores[0])
    expect(onRestore).toHaveBeenCalledWith("v2")
  })

  it("offers no restore while there is nothing published", () => {
    render(<VersionList {...props({ publishedVersionId: null })} />)

    expect(screen.queryByRole("button", { name: /Restore/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Publish this record once/)).toBeInTheDocument()
  })

  it("says only older versions can be restored when none is", () => {
    render(<VersionList {...props({ versions: [version(1)], publishedVersionId: "v1" })} />)

    expect(screen.getByText(/Only versions older than the live version/)).toBeInTheDocument()
  })

  it("hides restore entirely from a reader without the role", () => {
    render(<VersionList {...props({ canRestore: false })} />)

    expect(screen.queryByRole("button", { name: /Restore/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/Publish this record once/)).not.toBeInTheDocument()
  })

  it("disables restore while a request is in flight", () => {
    render(<VersionList {...props({ pending: true })} />)

    for (const button of screen.getAllByRole("button", { name: /Restore/ })) {
      expect(button).toBeDisabled()
    }
  })

  it("opens a version snapshot by number", async () => {
    const onView = vi.fn()
    render(<VersionList {...props({ onView })} />)

    await userEvent.click(screen.getByRole("button", { name: "View version 2" }))

    expect(onView).toHaveBeenCalledWith("v2")
  })
})
