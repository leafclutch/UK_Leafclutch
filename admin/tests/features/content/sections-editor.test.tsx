import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({
  loadContentVersion: vi.fn(),
  loadContentVersions: vi.fn(),
  publishContentRecord: vi.fn(),
  rollbackContentRecord: vi.fn(),
  saveContentDraft: vi.fn(),
  submitContentRecord: vi.fn(),
  unpublishContentRecord: vi.fn(),
}))

const session = vi.hoisted(() => ({ role: "admin" as "admin" | "editor" }))

vi.mock("@/lib/actions/content", () => actions)
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    role: session.role,
    initials: "ST",
  }),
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
  session.role = "admin"
  actions.publishContentRecord.mockResolvedValue({
    ok: true,
    data: contentRecord({ id: "hero", slug: "hero", published_version_id: "v1" }),
  })
  actions.submitContentRecord.mockResolvedValue({
    ok: true,
    data: contentRecord({ id: "hero", slug: "hero", draft_state: "in_review" }),
  })
  actions.unpublishContentRecord.mockResolvedValue({
    ok: true,
    data: {
      record: contentRecord({ id: "hero", slug: "hero", draft_version_id: "v2" }),
      values: { payload: {} },
    },
  })
})

describe("the page sections editor", () => {
  it("opens on the first section with its tab rail", () => {
    renderWithQuery(<SectionsEditor sections={sections()} />)

    expect(screen.getByRole("heading", { name: "Hero" })).toBeInTheDocument()
    expect(screen.getByRole("tablist", { name: "Page sections" })).toBeInTheDocument()
  })

  it("lets an admin publish the active section and unpublish it again", async () => {
    renderWithQuery(<SectionsEditor sections={sections()} />)

    await userEvent.click(screen.getByRole("button", { name: "Publish" }))

    await waitFor(() =>
      expect(actions.publishContentRecord).toHaveBeenCalledWith({
        collection: "page-sections",
        id: "hero",
        path: "/sections",
      }),
    )
    expect(await screen.findByText("Published")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Unpublish" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText(/Hero leaves the public site/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Unpublish section" }))

    await waitFor(() =>
      expect(actions.unpublishContentRecord).toHaveBeenCalledWith({
        collection: "page-sections",
        id: "hero",
        path: "/sections",
      }),
    )
    expect(await screen.findByText("Draft")).toBeInTheDocument()
  })

  it("lets an editor submit the active section for review", async () => {
    session.role = "editor"
    renderWithQuery(<SectionsEditor sections={sections()} />)

    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Submit for review" }))

    await waitFor(() =>
      expect(actions.submitContentRecord).toHaveBeenCalledWith({
        collection: "page-sections",
        id: "hero",
        path: "/sections",
      }),
    )
    expect(await screen.findByText("In review")).toBeInTheDocument()
  })
})
