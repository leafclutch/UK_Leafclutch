import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  approveLegalPageRecord: vi.fn(),
  createContentRecord: vi.fn(),
  deleteContentRecord: vi.fn(),
  loadContentVersion: vi.fn(),
  loadContentVersions: vi.fn(),
  publishContentRecord: vi.fn(),
  reorderContentRecords: vi.fn(),
  rollbackContentRecord: vi.fn(),
  saveContentDraft: vi.fn(),
  submitContentRecord: vi.fn(),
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
  usePathname: () => "/legal",
}))

import { LegalScreen } from "@/features/policies/legal-screen"
import { contentRecord, loadedCollection } from "../../support/fixtures"
import { renderWithQuery } from "../../support/render"

beforeEach(() => {
  vi.clearAllMocks()
  actions.loadContentVersions.mockResolvedValue({ ok: true, data: [] })
  actions.loadContentVersion.mockResolvedValue({ ok: true, data: { data: {} } })
})

describe("the legal pages screen", () => {
  it("heads the screen with the open page and lists it", () => {
    renderWithQuery(
      <LegalScreen
        legal={loadedCollection(
          [contentRecord({ id: "l1", slug: "privacy", published_version_id: "v1" })],
          { l1: { title: "Privacy policy", body: "…" } },
        )}
      />,
    )

    expect(screen.getByRole("heading", { name: "Privacy policy" })).toBeInTheDocument()
  })
})
