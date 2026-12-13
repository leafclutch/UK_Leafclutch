import { beforeEach, describe, expect, it, vi } from "vitest"

const api = vi.hoisted(() => ({
  saveDraft: vi.fn(),
  readContent: vi.fn(),
  rollbackContent: vi.fn(),
}))
const auth = vi.hoisted(() => ({ requireRole: vi.fn(), requireSessionUser: vi.fn() }))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }))

vi.mock("@/lib/auth/server", () => auth)
vi.mock("next/cache", () => cache)
vi.mock("@/lib/api/content", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/content")>()),
  saveDraft: api.saveDraft,
  readContent: api.readContent,
  rollbackContent: api.rollbackContent,
}))

import { rollbackContentRecord, saveContentDraft } from "@/lib/actions/content"
import type { ContentRecord } from "@/lib/content-state"

function record(overrides: Partial<ContentRecord> = {}): ContentRecord {
  return {
    id: "r1",
    slug: "how-long",
    revision: 2,
    draft_state: "draft",
    draft_version_id: "v2",
    published_version_id: "v1",
    updatedBy: "Sandesh Thapa",
    updatedAt: "3 Dec, 09:30",
    ...overrides,
  }
}

const savedVersion = {
  id: "v3",
  version_number: 3,
  created_at: "2026-12-11T09:00:00Z",
  created_by: null,
  data: {},
}

const input = {
  collection: "faqs" as const,
  id: "r1",
  data: { question: "How long?" },
  expectedVersionId: "v2",
  path: "/faqs",
  record: record(),
}

beforeEach(() => {
  vi.resetAllMocks()
  auth.requireSessionUser.mockResolvedValue(undefined)
})

describe("saveContentDraft", () => {
  it("reports the committed write as done when the read-back fails", async () => {
    api.saveDraft.mockResolvedValue(savedVersion)
    api.readContent.mockRejectedValue(new Error("503 service unavailable"))

    const result = await saveContentDraft(input)

    expect(api.saveDraft).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).toMatchObject({
        draft_version_id: "v3",
        revision: 3,
        published_version_id: "v1",
      })
    }
  })

  it("returns the re-read record when the read-back succeeds", async () => {
    api.saveDraft.mockResolvedValue(savedVersion)
    api.readContent.mockResolvedValue({
      id: "r1",
      slug: "how-long",
      draft_state: "unpublished_changes",
      draft_version_id: "v3",
      published_version_id: "v1",
      updated_by: { name: "Rakesh Patel" },
      updated_at: "2026-12-11T09:00:00Z",
      draft: { version_number: 3, data: {} },
    })

    const result = await saveContentDraft(input)

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.revision).toBe(3)
      expect(result.data.updatedBy).toBe("Rakesh Patel")
    }
  })

  it("fails only when the write itself fails", async () => {
    api.saveDraft.mockRejectedValue(new Error("boom"))

    const result = await saveContentDraft(input)

    expect(result.ok).toBe(false)
    expect(api.readContent).not.toHaveBeenCalled()
  })
})

function version(id: string, number: number, question: string) {
  return {
    id,
    version_number: number,
    created_at: "2026-12-11T09:00:00Z",
    created_by: null,
    data: { collection: "faqs", question, answer: "Set" },
  }
}

function rolledBackDetail(draftId = "v2", publishedId = "v1") {
  return {
    id: "r1",
    slug: "how-long",
    draft_state: "draft",
    draft_version_id: draftId,
    published_version_id: publishedId,
    updated_by: { id: "u1", name: "Admin" },
    updated_at: "2026-12-11T09:00:00Z",
    draft: version(draftId, draftId === "v2" ? 2 : 1, "NEW"),
    published: version(publishedId, 1, "OLD"),
  }
}

const rollback = {
  collection: "faqs" as const,
  id: "r1",
  versionId: "v1",
  path: "/faqs",
}

describe("rollbackContentRecord", () => {
  it("copies the restored version onto the draft so the editor shows it", async () => {
    api.rollbackContent.mockResolvedValue(rolledBackDetail())
    api.saveDraft.mockResolvedValue(version("v3", 3, "OLD"))
    api.readContent.mockResolvedValue({
      ...rolledBackDetail("v3", "v1"),
      draft: version("v3", 3, "OLD"),
    })

    const result = await rollbackContentRecord(rollback)

    expect(api.saveDraft).toHaveBeenCalledWith(
      "faqs",
      "r1",
      rolledBackDetail().published!.data,
      "v2",
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.values).toMatchObject({ question: "OLD" })
    }
  })

  it("does nothing extra when the draft already is the restored version", async () => {
    api.rollbackContent.mockResolvedValue(rolledBackDetail("v1", "v1"))

    const result = await rollbackContentRecord(rollback)

    expect(api.saveDraft).not.toHaveBeenCalled()
    expect(result.ok).toBe(true)
  })

  it("still succeeds, keeping the rollback, when the draft copy fails", async () => {
    api.rollbackContent.mockResolvedValue(rolledBackDetail())
    api.saveDraft.mockRejectedValue(new Error("boom"))

    const result = await rollbackContentRecord(rollback)

    expect(result.ok).toBe(true)
    expect(api.readContent).not.toHaveBeenCalled()
  })
})
