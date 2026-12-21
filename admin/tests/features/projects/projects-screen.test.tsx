import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  createContentRecord: vi.fn(),
  publishContentRecord: vi.fn(),
  unpublishContentRecord: vi.fn(),
}))

vi.mock("@/lib/actions/content", () => actions)
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ id: "u1", name: "Sandesh Thapa", role: "admin", initials: "ST" }),
}))
vi.mock("@/components/providers/picker-records-provider", () => ({
  useInvalidatePickerRecords: () => vi.fn(),
  usePickerRecords: () => ({
    service: [],
    project: [],
    proof_figure: [],
    testimonial: [],
    media: [],
  }),
}))
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({ trackResult: async (p: Promise<unknown>) => await p, notify: vi.fn() }),
}))
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

import { ProjectsScreen } from "@/features/projects/projects-screen"
import { contentRecord, loadedCollection } from "../../support/fixtures"
import { renderWithQuery } from "../../support/render"

function categories() {
  return loadedCollection([contentRecord({ id: "c1", slug: "extensions" })], {
    c1: { name: "Extensions" },
  })
}

function projects() {
  return loadedCollection([contentRecord({ id: "p1", slug: "loft-refit" })], {
    p1: { title: "Loft refit", client_need: "More space" },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("the projects index", () => {
  it("heads the screen and shows each project", () => {
    renderWithQuery(<ProjectsScreen categories={categories()} projects={projects()} />)

    expect(screen.getByRole("heading", { name: "Projects" })).toBeInTheDocument()
    expect(screen.getByText("Loft refit")).toBeInTheDocument()
  })

  it("says the list is empty and offers to create the first project", () => {
    renderWithQuery(<ProjectsScreen categories={categories()} projects={loadedCollection([])} />)

    expect(screen.getByText("No projects yet")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: /New project/ }).length).toBeGreaterThan(0)
  })
})
