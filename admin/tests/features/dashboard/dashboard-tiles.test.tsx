// The count-up is an animation; reduced motion renders the final figure at once.
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Inbox } from "lucide-react"
import { describe, expect, it, vi } from "vitest"

import { BentoTile, MetricTile } from "@/features/dashboard/bento-tile"
import type { PipelineCounts } from "@/lib/api/dashboard"
import type { ReviewItem } from "@/lib/api/dashboard"

import { ContentPipeline } from "@/features/dashboard/content-pipeline"
import { ReviewQueue } from "@/features/dashboard/review-queue"

const PIPELINE: PipelineCounts = {
  draft: 2,
  in_review: 1,
  published: 5,
  unpublished_changes: 2,
  total: 10,
}

function item(overrides: Partial<ReviewItem>): ReviewItem {
  return {
    id: "i1",
    title: "Leaf refit",
    href: "/projects/p1",
    section: "Project",
    status: "draft",
    owner: "Sandesh Thapa",
    updated: "3 Dec, 09:30",
    ...overrides,
  }
}

describe("BentoTile", () => {
  it("is a labelled region carrying its own heading", () => {
    render(
      <BentoTile label="Awaiting review: 2 items" icon={Inbox} tone="warning" title="Review queue">
        <p>Body</p>
      </BentoTile>,
    )

    const region = screen.getByRole("region", { name: "Awaiting review: 2 items" })
    expect(within(region).getByRole("heading", { name: "Review queue" })).toBeInTheDocument()
    expect(within(region).getByText("Body")).toBeInTheDocument()
  })
})

describe("MetricTile", () => {
  it("links to its screen and names the figure for a screen reader", async () => {
    render(
      <MetricTile
        href="/media"
        label="Media"
        value={12}
        note="0 private"
        tone="info"
        icon={Inbox}
      />,
    )

    const link = screen.getByRole("link", { name: "Media: 12. 0 private" })
    expect(link).toHaveAttribute("href", "/media")
    expect(await within(link).findByText("12")).toBeInTheDocument()
  })
})

describe("ContentPipeline", () => {
  it("names the region with the total and lists every state", () => {
    render(<ContentPipeline pipeline={PIPELINE} />)

    expect(screen.getByRole("region", { name: "Content pipeline: 10 records" })).toBeInTheDocument()
    expect(screen.getByText("10 records across the site.")).toBeInTheDocument()

    for (const label of ["Draft", "In review", "Published", "Unpublished changes"]) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it("counts live content as published plus unpublished changes", () => {
    render(<ContentPipeline pipeline={PIPELINE} />)

    // 5 published + 2 unpublished changes of 10 records.
    expect(screen.getByText("70%")).toBeInTheDocument()
  })

  it("survives an empty pipeline without dividing by zero", () => {
    render(
      <ContentPipeline
        pipeline={{ draft: 0, in_review: 0, published: 0, unpublished_changes: 0, total: 0 }}
      />,
    )

    expect(screen.getByText("0%")).toBeInTheDocument()
  })
})

describe("ReviewQueue", () => {
  it("names the region with its item count and filters in place", async () => {
    render(
      <ReviewQueue items={[item({}), item({ id: "i2", title: "Solar", status: "in_review" })]} />,
    )

    expect(screen.getByRole("region", { name: "Awaiting review: 2 items" })).toBeInTheDocument()

    const filters = within(screen.getByRole("group", { name: "Filter review items" }))
    const inReview = filters.getByRole("button", { name: /In review/ })

    await userEvent.click(inReview)

    expect(inReview).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByText("1 item shown.")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryAllByRole("link", { name: "Leaf refit" })).toHaveLength(0),
    )
  })

  it("explains an empty in-view result and offers to show everything", async () => {
    render(<ReviewQueue items={[item({ status: "draft" })]} />)

    const filters = within(screen.getByRole("group", { name: "Filter review items" }))
    await userEvent.click(filters.getByRole("button", { name: /In review/ }))

    expect(screen.getAllByText("Nothing in this view.").length).toBeGreaterThan(0)

    await userEvent.click(screen.getAllByRole("button", { name: /Show all items/ })[0])
    expect(screen.getAllByRole("link", { name: "Leaf refit" }).length).toBeGreaterThan(0)
  })

  it("shows the empty state when nothing is waiting", () => {
    render(<ReviewQueue items={[]} />)

    expect(screen.getByText("Nothing to review")).toBeInTheDocument()
    expect(
      screen.getByText("Drafts and submitted items will queue here for a decision."),
    ).toBeInTheDocument()
  })

  it("names the full queue when only the newest page is returned", () => {
    render(<ReviewQueue items={[item({})]} total={120} />)

    expect(screen.getByRole("region", { name: "Awaiting review: 120 items" })).toBeInTheDocument()
    expect(
      screen.getByText("Drafts and submitted items. Showing the newest 1 of 120."),
    ).toBeInTheDocument()
  })

  it("links each row to the record it names", () => {
    render(<ReviewQueue items={[item({})]} />)

    for (const link of screen.getAllByRole("link", { name: "Leaf refit" })) {
      expect(link).toHaveAttribute("href", "/projects/p1")
    }
    expect(screen.getAllByRole("link", { name: /Open/ }).length).toBeGreaterThan(0)
  })
})

// Silence an unused-import complaint when the suite is trimmed.
void vi
