import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/actions/content", () => ({
  loadContentVersion: vi.fn(),
  loadContentVersions: vi.fn(),
  rollbackContentRecord: vi.fn(),
  saveContentDraft: vi.fn(),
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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}))

import { SectionsEditor } from "@/features/content/sections-editor"
import type { LoadedSection } from "@/lib/api/content"
import { SECTION_KEYS, type SectionKey } from "@/lib/types/content"
import { contentRecord } from "../../support/fixtures"
import { renderWithQuery } from "../../support/render"

function sections(): Record<SectionKey, LoadedSection> {
  return Object.fromEntries(
    SECTION_KEYS.map((key) => [
      key,
      {
        record: contentRecord({ id: key, slug: key }),
        values: {},
        meta: {
          status: "draft" as const,
          revision: 1,
          updatedBy: "Sandesh Thapa",
          updatedAt: "3 Dec, 09:30",
        },
      },
    ]),
  ) as Record<SectionKey, LoadedSection>
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("the page sections editor", () => {
  it("opens on the first section with its tab rail", () => {
    renderWithQuery(<SectionsEditor sections={sections()} />)

    expect(screen.getByRole("heading", { name: "Hero" })).toBeInTheDocument()
    expect(screen.getByRole("tablist", { name: "Page sections" })).toBeInTheDocument()
  })
})
