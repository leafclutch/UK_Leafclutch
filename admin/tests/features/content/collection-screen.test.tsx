import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SaveQueueProvider } from "@/components/providers/save-queue-provider"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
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

const session = vi.hoisted(() => ({ role: "admin" as "admin" | "editor" }))

vi.mock("@/lib/actions/content", () => actions)
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/faqs",
}))
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    email: "s@example.com",
    role: session.role,
    initials: "ST",
  }),
}))
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({
    track: vi.fn(),
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))
vi.mock("@/hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }))

import { CollectionScreen, type CollectionViewConfig } from "@/features/content/collection-screen"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

function record(overrides: Partial<ContentRecord> = {}): ContentRecord {
  return {
    id: "r1",
    slug: "how-long",
    revision: 2,
    draft_state: "draft",
    draft_version_id: "v2",
    published_version_id: null,
    updatedBy: "Sandesh Thapa",
    updatedAt: "3 Dec, 09:30",
    ...overrides,
  }
}

function view(overrides: Partial<CollectionViewConfig> = {}): CollectionViewConfig {
  return {
    id: "faqs",
    collection: "faqs",
    path: "/faqs",
    label: "FAQs",
    singular: "FAQ",
    records: [],
    values: {},
    title: (values: FormValues) => (typeof values.question === "string" ? values.question : ""),
    description: () => undefined,
    groups: () => [
      {
        title: "Question",
        fields: [{ name: "question", label: "Question", control: "text" }],
      },
    ],
    create: () => ({
      record: record({ id: "new", slug: "new-faq", revision: 0, draft_version_id: null }),
      values: { question: "" },
    }),
    ...overrides,
  }
}

function renderScreen(overrides: Partial<CollectionViewConfig> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <SaveQueueProvider>
        <CollectionScreen label="FAQs" views={[view(overrides)]} />
      </SaveQueueProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  session.role = "admin"
  actions.createContentRecord.mockResolvedValue({
    ok: true,
    data: {
      record: record({ id: "new", slug: "new-faq", revision: 0, draft_version_id: null }),
      values: { question: "" },
    },
  })
  actions.saveContentDraft.mockResolvedValue({ ok: true, data: record({ revision: 3 }) })
})

describe("an empty collection", () => {
  it("says the list is empty and offers to create the first record", () => {
    renderScreen()

    expect(screen.getByRole("heading", { name: "No faqs yet" })).toBeInTheDocument()
    expect(screen.getByText("This list is empty")).toBeInTheDocument()
    expect(
      screen.getByText("New records will appear here once you create them."),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /New FAQ/ })).toBeInTheDocument()
  })

  it("creates a record through the server action", async () => {
    renderScreen()

    await userEvent.click(screen.getByRole("button", { name: /New FAQ/ }))

    await waitFor(() =>
      expect(actions.createContentRecord).toHaveBeenCalledWith({
        collection: "faqs",
        data: { question: "" },
        slug: undefined,
        kind: undefined,
        path: "/faqs",
      }),
    )
  })

  it("offers no create action for a fixed collection", () => {
    renderScreen({ create: undefined })

    expect(screen.queryByRole("button", { name: /New FAQ/ })).not.toBeInTheDocument()
  })
})

describe("a collection with a record", () => {
  const faq = record()

  it("shows the record title, its state and the editor actions", () => {
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    expect(screen.getByRole("heading", { name: "How long does it take?" })).toBeInTheDocument()
    expect(screen.getByText("Draft")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Submit for review/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Publish" })).toBeInTheDocument()
  })

  it("hides the client-approval warning from editors", () => {
    session.role = "editor"
    renderScreen({
      requiresApproval: true,
      records: [faq],
      values: { r1: { question: "How long does it take?" } },
    })

    expect(screen.queryByText(/active client approval/)).not.toBeInTheDocument()
  })

  it("shows the client-approval warning to admins", () => {
    renderScreen({
      requiresApproval: true,
      records: [faq],
      values: { r1: { question: "How long does it take?" } },
    })

    expect(screen.getByText(/active client approval/)).toBeInTheDocument()
  })

  it("asks before editing once the record is in review", async () => {
    session.role = "editor"
    actions.submitContentRecord.mockResolvedValue({
      ok: true,
      data: record({ draft_state: "in_review", draft_version_id: "v3" }),
    })
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    const question = screen.getByRole("textbox", { name: "Question" })
    await userEvent.type(question, "?")
    await userEvent.click(screen.getByRole("button", { name: /Submit for review/ }))
    await waitFor(() =>
      expect(actions.submitContentRecord).toHaveBeenCalledWith({
        collection: "faqs",
        id: "r1",
        path: "/faqs",
      }),
    )

    await userEvent.type(question, "!")

    expect(await screen.findByText("Edit while in review?")).toBeInTheDocument()
  })

  it("warns again on the next review cycle without a page refresh", async () => {
    session.role = "editor"
    actions.submitContentRecord.mockResolvedValue({
      ok: true,
      data: record({ draft_state: "in_review", draft_version_id: "v3" }),
    })
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    const question = screen.getByRole("textbox", { name: "Question" })

    // First cycle: submit, edit, continue.
    await userEvent.click(screen.getByRole("button", { name: /Submit for review/ }))
    await userEvent.type(question, "!")
    await userEvent.click(await screen.findByRole("button", { name: "Continue editing" }))

    // Saving moves the record back to draft.
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(actions.saveContentDraft).toHaveBeenCalled())

    // Second cycle: submit again, and the next edit must warn again.
    await userEvent.click(screen.getByRole("button", { name: /Submit for review/ }))
    await userEvent.type(question, "?")

    expect(await screen.findByText("Edit while in review?")).toBeInTheDocument()
  })

  it("shows the saved revision and who last touched it", () => {
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    expect(screen.getByText(/Version 2/)).toBeInTheDocument()
    expect(screen.getByText(/Sandesh Thapa/)).toBeInTheDocument()
  })

  it("saves an edit through the draft action", async () => {
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    await userEvent.type(screen.getByLabelText("Question"), "!")
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() =>
      expect(actions.saveContentDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: "faqs",
          id: "r1",
          path: "/faqs",
          expectedVersionId: "v2",
        }),
      ),
    )
  })

  it("flags unsaved changes", async () => {
    renderScreen({ records: [faq], values: { r1: { question: "How long does it take?" } } })

    await userEvent.type(screen.getByLabelText("Question"), "!")

    expect(screen.getAllByText("Unsaved changes").length).toBeGreaterThan(0)
  })

  it("saves every dirty record when the unsaved-changes dialog saves", async () => {
    renderScreen({
      records: [record({ id: "r1" }), record({ id: "r2", slug: "how-much" })],
      values: { r1: { question: "One" }, r2: { question: "Two" } },
    })

    // Edit the first FAQ, switch to the second, and edit that one too.
    await userEvent.type(screen.getByLabelText("Question"), "?")
    await userEvent.click(screen.getAllByRole("button", { name: /^Two/ })[0])
    await userEvent.type(screen.getByLabelText("Question"), "!")

    // Leave through an in-app link: the guard offers to save before leaving.
    const link = document.createElement("a")
    link.href = "/projects"
    document.body.append(link)
    await userEvent.click(link)

    const dialog = await screen.findByRole("dialog", { name: "Unsaved changes" })
    await userEvent.click(within(dialog).getByRole("button", { name: /Save changes/ }))

    await waitFor(() => expect(actions.saveContentDraft).toHaveBeenCalledTimes(2))
    expect(actions.saveContentDraft).toHaveBeenCalledWith(expect.objectContaining({ id: "r1" }))
    expect(actions.saveContentDraft).toHaveBeenCalledWith(expect.objectContaining({ id: "r2" }))

    link.remove()
  })
})
