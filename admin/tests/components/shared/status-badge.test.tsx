import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { StatusBadge } from "@/components/shared/status-badge"
import type { ContentStatus } from "@/lib/types/content"

const LABELS: Array<[ContentStatus, string]> = [
  ["draft", "Draft"],
  ["in_review", "In review"],
  ["published", "Published"],
  ["unpublished", "Unpublished"],
  ["archived", "Archived"],
]

describe("StatusBadge", () => {
  it.each(LABELS)("labels %s as %s", (status, label) => {
    render(<StatusBadge status={status} />)

    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it("keeps the dot decorative so the label carries the meaning", () => {
    const { container } = render(<StatusBadge status="published" />)

    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument()
  })
})
