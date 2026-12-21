import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({ resendInviteAction: vi.fn() }))

vi.mock("@/lib/actions/users", () => actions)
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({
    track: vi.fn(),
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { ActivityStats } from "@/features/dashboard/activity-stats"
import { EnquirySummary } from "@/features/dashboard/enquiry-summary"
import { SectionSummary } from "@/features/dashboard/section-summary"
import { StaffSummary } from "@/features/dashboard/staff-summary"

beforeEach(() => {
  vi.clearAllMocks()
  actions.resendInviteAction.mockResolvedValue({ ok: true, data: undefined })
})

describe("EnquirySummary", () => {
  const enquiries = { new: 3, inProgress: 2, closed: 5, total: 10, oldestUnansweredDays: 4 }

  it("names the region and draws one meter per status", () => {
    render(<EnquirySummary enquiries={enquiries} />)

    expect(screen.getByRole("region", { name: "Enquiries: 10 total" })).toBeInTheDocument()
    for (const label of ["New", "In progress", "Closed"]) {
      expect(screen.getByRole("meter", { name: label })).toBeInTheDocument()
    }
  })

  it("names the status split for a screen reader", () => {
    render(<EnquirySummary enquiries={enquiries} />)

    expect(screen.getByRole("img", { name: "New 3, In progress 2, Closed 5" })).toBeInTheDocument()
  })

  it("counts the oldest unanswered wait in days, singular and plural", () => {
    const { rerender } = render(<EnquirySummary enquiries={enquiries} />)
    expect(screen.getByText("Oldest unanswered: 4 days.")).toBeInTheDocument()

    rerender(<EnquirySummary enquiries={{ ...enquiries, oldestUnansweredDays: 1 }} />)
    expect(screen.getByText("Oldest unanswered: 1 day.")).toBeInTheDocument()
  })

  it("says nothing is waiting when every enquiry has been answered", () => {
    render(<EnquirySummary enquiries={{ ...enquiries, oldestUnansweredDays: null }} />)

    expect(screen.getByText("Nothing waiting for a first reply.")).toBeInTheDocument()
  })

  it("links through to the inbox", () => {
    render(<EnquirySummary enquiries={enquiries} />)

    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", "/enquiries")
  })
})

describe("SectionSummary", () => {
  const sections = [
    { id: "services", label: "Services", href: "/services", total: 6, toReview: 2 },
    { id: "projects", label: "Projects", href: "/projects", total: 4, toReview: 0 },
  ]

  it("lists every section with its total and the count to review", () => {
    render(<SectionSummary sections={sections} />)

    expect(screen.getByRole("region", { name: "Content by collection" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Services/ })).toHaveAttribute("href", "/services")
    expect(screen.getByText("2 to review")).toBeInTheDocument()
    expect(screen.queryByText("0 to review")).not.toBeInTheDocument()
  })

  it("draws one bar per section", () => {
    const { container } = render(<SectionSummary sections={sections} />)

    expect(container.querySelectorAll('[data-slot="section-bar"]')).toHaveLength(sections.length)
  })

  it("scales each column against the largest section", () => {
    const { container } = render(<SectionSummary sections={sections} />)

    const heights = Array.from(container.querySelectorAll('[data-slot="section-bar"]')).map((bar) =>
      Number.parseFloat((bar as HTMLElement).style.height),
    )

    expect(heights[0]).toBe(100)
    expect(heights[1]).toBeCloseTo(66.7, 0)
  })

  it("colours each bar with its own section tone", () => {
    const { container } = render(<SectionSummary sections={sections} />)

    const [services, projects] = Array.from(
      container.querySelectorAll('[data-slot="section-bar-total"]'),
    )

    expect(services).toHaveClass("bg-violet")
    expect(projects).toHaveClass("bg-success")
  })

  it("marks the work waiting on a decision in amber", () => {
    const { container } = render(<SectionSummary sections={sections} />)

    const reviews = Array.from(container.querySelectorAll('[data-slot="section-bar-review"]'))

    expect(reviews).toHaveLength(1)
    expect(reviews[0]).toHaveClass("bg-amber-400")
    expect(Number.parseFloat((reviews[0] as HTMLElement).style.height)).toBeCloseTo(33.3, 0)
  })

  it("draws no review band for a section with nothing waiting", () => {
    const { container } = render(
      <SectionSummary sections={[sections[0], { ...sections[1], toReview: 0 }]} />,
    )

    expect(container.querySelectorAll('[data-slot="section-bar-review"]')).toHaveLength(1)
  })

  it("copes with an empty section without dividing by zero", () => {
    const { container } = render(
      <SectionSummary
        sections={[{ id: "legal", label: "Legal", href: "/legal", total: 0, toReview: 0 }]}
      />,
    )

    expect(
      Number.parseFloat(
        (container.querySelector('[data-slot="section-bar"]') as HTMLElement).style.height,
      ),
    ).toBe(0)
  })
})

describe("ActivityStats", () => {
  const activity = {
    publishes: 4,
    edits: 5,
    contributors: 2,
    lastChange: "3 days ago",
  }

  it("leads with the edit count and keeps publishes out of the card", async () => {
    render(<ActivityStats activity={activity} />)

    expect(screen.getByRole("region", { name: "Activity" })).toBeInTheDocument()
    expect(await screen.findByText("5")).toBeInTheDocument()
    expect(screen.queryByText("Publishes")).not.toBeInTheDocument()
    expect(screen.getByText("Contributors")).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()
    expect(screen.getByText("3 days ago")).toBeInTheDocument()
  })

  it("shows one avatar per contributor and folds the rest into a count", () => {
    const { container, rerender } = render(<ActivityStats activity={activity} />)

    expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(2)

    rerender(<ActivityStats activity={{ ...activity, contributors: 7 }} />)

    expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(5)
    expect(screen.getByText("+2")).toBeInTheDocument()
  })

  it("links to the audit log", () => {
    render(<ActivityStats activity={activity} />)

    expect(screen.getByRole("link", { name: "Audit log" })).toHaveAttribute("href", "/audit")
  })

  it("says when nothing has changed", () => {
    render(<ActivityStats activity={{ ...activity, lastChange: null }} />)

    expect(screen.getByText("None yet")).toBeInTheDocument()
  })
})

describe("StaffSummary", () => {
  const staff = {
    active: 5,
    mfaEnrolled: 4,
    invites: [
      {
        id: "i1",
        name: "Prince Shrestha",
        email: "prince@leafclutch.co.uk",
        role: "Editor",
        expires: "10 Dec",
      },
    ],
  }

  it("shows the 2FA coverage and the pending invite", () => {
    render(<StaffSummary staff={staff} />)

    expect(screen.getByRole("region", { name: "Staff: 5 active" })).toBeInTheDocument()
    expect(screen.getByText("80%")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("/ 5")).toBeInTheDocument()
    expect(screen.getByText("prince@leafclutch.co.uk")).toBeInTheDocument()
    expect(screen.getByText("Invited for Editor · expires on 10 Dec")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Invite people" })).not.toBeInTheDocument()
  })

  it("resends an invitation", async () => {
    render(<StaffSummary staff={staff} />)

    await userEvent.click(screen.getByRole("button", { name: "Resend" }))

    await waitFor(() =>
      expect(actions.resendInviteAction).toHaveBeenCalledWith({ id: "i1", path: "/" }),
    )
  })

  it("says when there is no one left to invite and links to the invite dialog", () => {
    render(<StaffSummary staff={{ ...staff, invites: [] }} />)

    expect(screen.getByText("No pending invites.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Invite people" })).toHaveAttribute(
      "href",
      "/users?invite=1",
    )
  })

  it("reports zero coverage for an empty team without dividing by zero", () => {
    render(<StaffSummary staff={{ active: 0, mfaEnrolled: 0, invites: [] }} />)

    expect(screen.getByText("0%")).toBeInTheDocument()
  })
})
