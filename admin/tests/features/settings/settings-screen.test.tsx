import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const actions = vi.hoisted(() => ({ saveContentDraft: vi.fn() }))

vi.mock("@/lib/actions/content", () => actions)
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}))
vi.mock("@/hooks/use-action-toast", () => ({
  useActionToast: () => ({
    track: vi.fn(),
    trackResult: async (promise: Promise<unknown>) => await promise,
  }),
}))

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
  actions.saveContentDraft.mockResolvedValue({
    ok: true,
    data: { ...settings().record, revision: 4 },
  })
})

describe("site settings", () => {
  it("heads the screen with the active tab and its state", () => {
    render(<SettingsScreen settings={settings()} />)

    expect(screen.getByRole("heading", { name: FIRST.title })).toBeInTheDocument()
    expect(screen.getByText(FIRST.description)).toBeInTheDocument()
    expect(screen.getByText(/Revision 3/)).toBeInTheDocument()
  })

  it("offers a tab for every settings section", () => {
    render(<SettingsScreen settings={settings()} />)

    const tabs = screen.getByRole("tablist", { name: "Site settings" })

    for (const tab of SETTINGS_TABS) {
      expect(screen.getByRole("tab", { name: new RegExp(tab.title) })).toBeInTheDocument()
    }
    expect(tabs).toBeInTheDocument()
  })

  it("shows the active tab's fields", () => {
    render(<SettingsScreen settings={settings()} />)

    expect(screen.getByLabelText(new RegExp(FIRST_FIELD.label))).toBeInTheDocument()
  })

  it("switches panel when another tab is chosen", async () => {
    render(<SettingsScreen settings={settings()} />)

    await userEvent.click(screen.getByRole("tab", { name: new RegExp(SECOND.title) }))

    expect(screen.getByRole("heading", { name: SECOND.title })).toBeInTheDocument()
  })

  it("saves an edit as the settings draft", async () => {
    const field = FIRST_FIELD
    render(<SettingsScreen settings={settings()} />)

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
})
