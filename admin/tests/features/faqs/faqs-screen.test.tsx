import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/actions/content", () => ({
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
  usePathname: () => "/faqs",
}))

import { FaqsScreen } from "@/features/faqs/faqs-screen"
import { contentRecord, loadedCollection } from "../../support/fixtures"
import { renderWithQuery } from "../../support/render"

describe("the FAQ screen", () => {
  it("heads the screen and lists each question", () => {
    renderWithQuery(
      <FaqsScreen
        faqs={loadedCollection([contentRecord({ id: "f1" })], {
          f1: { question: "How long does it take?", answer: "About six weeks." },
        })}
      />,
    )

    expect(screen.getByRole("heading", { name: "FAQs" })).toBeInTheDocument()
    expect(screen.getByText("How long does it take?")).toBeInTheDocument()
  })

  it("says the list is empty", () => {
    renderWithQuery(<FaqsScreen faqs={loadedCollection([])} />)

    expect(screen.getByText("No FAQs yet")).toBeInTheDocument()
  })
})
