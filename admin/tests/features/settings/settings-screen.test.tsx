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

vi.mock("@/lib/actions/content", () => actions)
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    email: "s@example.com",
    role: "admin",
    initials: "ST",
  }),
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}))
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({
    track: vi.fn(),
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))

import { renderWithQuery } from "../../support/render"
import { SettingsScreen } from "@/features/settings/settings-screen"
import { SETTINGS_TABS } from "@/config/settings-fields"
import type { LoadedSingleton } from "@/lib/api/content"

const FIRST = SETTINGS_TABS[0]
const SECOND = SETTINGS_TABS[1]
const FIRST_FIELD = FIRST.groups[0]?.fields[0]

function settings(overrides: Partial<LoadedSingleton> = {}): LoadedSingleton {
  return {
    record: {
      id: "s1",
      slug: "",
      revision: 3,
      draft_state: "draft",
      draft_version_id: "v3",
      published_version_id: null,
      updatedBy: "Sandesh Thapa",
      updatedAt: "3 Dec, 09:30",
    },
    values: { [FIRST_FIELD.name]: "Leafclutch Ltd" },
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  actions.loadContentVersions.mockResolvedValue({ ok: true, data: [] })
  actions.loadContentVersion.mockResolvedValue({ ok: false, message: "Not found" })
  actions.publishContentRecord.mockResolvedValue({
    ok: true,
    data: { ...settings().record, published_version_id: "v3" },
  })
  actions.rollbackContentRecord.mockResolvedValue({
    ok: true,
    data: { record: settings().record, values: {} },
  })
  actions.submitContentRecord.mockResolvedValue({
    ok: true,
    data: { ...settings().record, draft_state: "in_review" },
  })
  actions.unpublishContentRecord.mockResolvedValue({
    ok: true,
    data: { record: settings().record, values: settings().values },
  })
  actions.saveContentDraft.mockResolvedValue({
    ok: true,
    data: { ...settings().record, revision: 4 },
  })
})

describe("site settings", () => {
  it("heads the screen as one settings record and describes the active tab", () => {
    renderWithQuery(<SettingsScreen settings={settings()} />)

    expect(screen.getByRole("heading", { name: "Site settings" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: FIRST.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText(FIRST.description)).toBeInTheDocument()
    expect(screen.getByText("Draft")).toBeInTheDocument()
    expect(screen.getByText(/Version 3/)).toBeInTheDocument()
  })

  it("offers a tab for every settings section", () => {
    renderWithQuery(<SettingsScreen settings={settings()} />)

    const tabs = screen.getByRole("tablist", { name: "Site settings" })

    for (const tab of SETTINGS_TABS) {
      expect(screen.getByRole("tab", { name: new RegExp(tab.title) })).toBeInTheDocument()
    }
    expect(tabs).toBeInTheDocument()
  })

  it("shows the active tab's fields", () => {
    renderWithQuery(<SettingsScreen settings={settings()} />)

    expect(screen.getByLabelText(new RegExp(FIRST_FIELD.label))).toBeInTheDocument()
  })

  it("switches panel when another tab is chosen", async () => {
    renderWithQuery(<SettingsScreen settings={settings()} />)

    await userEvent.click(screen.getByRole("tab", { name: new RegExp(SECOND.title) }))

    expect(screen.getByRole("tab", { name: SECOND.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText(SECOND.description)).toBeInTheDocument()
  })

  it("confirms that publishing applies to every settings tab", async () => {
    renderWithQuery(<SettingsScreen settings={settings()} />)

    await userEvent.click(screen.getByRole("button", { name: "Publish site settings" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText(/This publishes every site settings tab/)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole("button", { name: "Publish site settings" }))

    await waitFor(() =>
      expect(actions.publishContentRecord).toHaveBeenCalledWith({
        collection: "site-settings",
        id: "s1",
        path: "/settings",
      }),
    )
  })

  it("opens version history from the header version text", async () => {
    actions.loadContentVersions.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "v3",
          version_number: 3,
          created_at: "2026-12-03T09:30:00Z",
          created_by: { id: "u1", name: "Sandesh Thapa" },
        },
      ],
    })
    renderWithQuery(<SettingsScreen settings={settings()} />)

    await userEvent.click(screen.getByRole("button", { name: /Show version history/ }))

    expect(actions.loadContentVersions).toHaveBeenCalledWith({
      collection: "site-settings",
      id: "s1",
    })
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Site settings version history")).toBeInTheDocument()
    expect(await within(dialog).findByText("Version 3")).toBeInTheDocument()
  })

  it("shows a read-only snapshot of an older settings version", async () => {
    actions.loadContentVersions.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "v3",
          version_number: 3,
          created_at: "2026-12-03T09:30:00Z",
          created_by: { id: "u1", name: "Sandesh Thapa" },
        },
      ],
    })
    actions.loadContentVersion.mockResolvedValue({
      ok: true,
      data: {
        id: "v3",
        version_number: 3,
        created_at: "2026-12-03T09:30:00Z",
        created_by: { id: "u1", name: "Sandesh Thapa" },
        data: { collection: "site-settings", legal_name: "Old Leafclutch Ltd" },
      },
    })
    renderWithQuery(<SettingsScreen settings={settings()} />)

    await userEvent.click(screen.getByRole("button", { name: /Show version history/ }))
    const history = await screen.findByRole("dialog")
    await userEvent.click(await within(history).findByRole("button", { name: "View version 3" }))

    expect(actions.loadContentVersion).toHaveBeenCalledWith({
      collection: "site-settings",
      id: "s1",
      versionId: "v3",
    })
    const snapshot = await screen.findByRole("dialog")
    expect(within(snapshot).getByText("Version 3")).toBeInTheDocument()
    expect(within(snapshot).getByText(/Read-only/)).toBeInTheDocument()
    expect(within(snapshot).getByDisplayValue("Old Leafclutch Ltd")).toBeInTheDocument()
  })

  it("saves an edit as the settings draft", async () => {
    const field = FIRST_FIELD
    renderWithQuery(<SettingsScreen settings={settings()} />)

    const input = screen.getByLabelText(new RegExp(field.label))
    await userEvent.clear(input)
    await userEvent.type(input, " Holdings")

    // Typing makes the section dirty, so the save action is offered.
    await userEvent.click(screen.getAllByRole("button", { name: "Save changes" })[0])

    await waitFor(() =>
      expect(actions.saveContentDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: "site-settings",
          id: "s1",
          expectedVersionId: "v3",
          path: "/settings",
        }),
      ),
    )
  })

  it("clears the unsaved marker immediately and restores it if the queued save fails", async () => {
    let resolveSave!: (value: unknown) => void
    actions.saveContentDraft.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSave = resolve
      }),
    )

    const field = FIRST_FIELD
    renderWithQuery(<SettingsScreen settings={settings()} />)

    const input = screen.getByLabelText(new RegExp(field.label))
    await userEvent.clear(input)
    await userEvent.type(input, " Holdings")

    const saveButton = screen.getAllByRole("button", { name: "Save changes" })[0]
    expect(saveButton).toBeEnabled()
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument()

    await userEvent.click(saveButton)

    expect(saveButton).toBeDisabled()
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument()

    resolveSave({ ok: false, message: "Network down", kind: "network" })

    await waitFor(() => expect(saveButton).toBeEnabled())
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument()
  })
})
