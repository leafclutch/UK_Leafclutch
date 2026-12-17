import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  createContentRecord: vi.fn(),
  deleteContentRecord: vi.fn(),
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

import { ServicesScreen } from "@/features/services/services-screen"
import { contentRecord, loadedCollection } from "../../support/fixtures"
import { renderWithQuery } from "../../support/render"

function categories() {
  return loadedCollection([contentRecord({ id: "c1", slug: "extensions" })], {
    c1: { name: "Extensions" },
  })
}

function services(published = false) {
  return loadedCollection(
    [
      contentRecord({
        id: "s1",
        slug: "loft",
        published_version_id: published ? "v1" : null,
      }),
    ],
    { s1: { title: "Loft conversions", short_description: "Rooftop space", category_id: "c1" } },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("the services index", () => {
  it("heads the screen and lists each service with its category", () => {
    renderWithQuery(<ServicesScreen categories={categories()} services={services()} />)

    expect(screen.getByRole("heading", { name: "Services" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Loft conversions" })).toBeInTheDocument()
    expect(screen.getAllByText("Extensions").length).toBeGreaterThan(0)
    expect(screen.getByText("Rooftop space")).toBeInTheDocument()
  })

  it("says the list is empty and offers to create the first service", () => {
    renderWithQuery(<ServicesScreen categories={categories()} services={loadedCollection([])} />)

    expect(screen.getByText("No services yet")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: /New service/ }).length).toBeGreaterThan(0)
  })

  it("publishes an unpublished service as an admin", async () => {
    const svc = services()
    actions.publishContentRecord.mockResolvedValue({
      ok: true,
      data: contentRecord({ id: "s1", published_version_id: "v1" }),
    })

    renderWithQuery(<ServicesScreen categories={categories()} services={svc} />)

    await userEvent.click(screen.getByRole("button", { name: "Publish" }))

    expect(actions.publishContentRecord).toHaveBeenCalledWith({
      collection: "services",
      id: "s1",
      path: "/services",
    })
  })
})
