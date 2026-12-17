import { beforeEach, describe, expect, it, vi } from "vitest"

import { authedRequest, listAllPages } from "@/lib/api/server"
import {
  contentValues,
  createContent,
  loadCollection,
  loadSections,
  loadSingleton,
  saveDraft,
  toRecord,
} from "@/lib/api/content"
import type { ContentItemDetail } from "@/lib/api/types"

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

vi.mock("@/lib/api/server", () => ({
  authedRequest: vi.fn(),
  listAllPages: vi.fn(),
}))

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const S1 = "11111111-1111-4111-8111-111111111111"
const S2 = "22222222-2222-4222-8222-222222222222"
const P1 = "33333333-3333-4333-8333-333333333333"

function detail(overrides: Partial<ContentItemDetail> = {}): ContentItemDetail {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    collection: "projects",
    slug: "leaf-refit",
    draft_state: "draft",
    draft_version_id: "v2",
    published_version_id: "v1",
    updated_at: "2026-12-03T09:30:00Z",
    updated_by: { id: "u1", name: "Sandesh Thapa" },
    ...overrides,
  } as ContentItemDetail
}

beforeEach(() => {
  vi.mocked(authedRequest).mockReset()
  vi.mocked(listAllPages).mockReset()
})

describe("toRecord", () => {
  it("maps the summary fields and falls back to the published revision", () => {
    const record = toRecord(detail({ draft: undefined, published: { version_number: 4 } as never }))

    expect(record).toMatchObject({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "leaf-refit",
      revision: 4,
      draft_state: "draft",
      draft_version_id: "v2",
      published_version_id: "v1",
      updatedBy: "Sandesh Thapa",
    })
  })

  it("prefers the draft revision, and defaults to zero with no versions", () => {
    expect(toRecord(detail({ draft: { version_number: 9 } as never })).revision).toBe(9)
    expect(toRecord(detail()).revision).toBe(0)
  })

  it("uses empty and safe defaults for missing optional fields", () => {
    const record = toRecord(
      detail({ slug: null, draft_version_id: null, updated_by: null, kind: "figure" }),
    )

    expect(record.slug).toBe("")
    expect(record.draft_version_id).toBeNull()
    expect(record.updatedBy).toBe("Unknown")
    expect(record.kind).toBe("figure")
  })

  it("formats the updated timestamp for record metadata", () => {
    expect(toRecord(detail({ updated_at: "2026-12-03T09:30:00Z" })).updatedAt).toBe("3 Dec, 09:30")
  })
})

describe("contentValues", () => {
  it("prefers the draft payload", () => {
    expect(
      contentValues(
        detail({
          draft: { data: { title: "Draft" } } as never,
          published: { data: { title: "Live" } } as never,
        }),
      ),
    ).toEqual({ title: "Draft" })
  })

  it("falls back to the published payload, then to an empty object", () => {
    expect(contentValues(detail({ published: { data: { title: "Live" } } as never }))).toEqual({
      title: "Live",
    })
    expect(contentValues(detail())).toEqual({})
  })
})

describe("loadCollection", () => {
  it("reads a detail for every summary and hydrates the values by id", async () => {
    vi.mocked(listAllPages).mockResolvedValue([{ id: A }, { id: B }] as never)
    vi.mocked(authedRequest).mockImplementation(async (path: string) =>
      path.endsWith(`/${A}`)
        ? detail({ id: A, draft: { data: { title: "A" } } as never })
        : detail({ id: B, published: { data: { title: "B" } } as never }),
    )

    const loaded = await loadCollection("projects")

    expect(loaded.records.map((record) => record.id)).toEqual([A, B])
    expect(loaded.values).toEqual({ [A]: { title: "A" }, [B]: { title: "B" } })
  })
})

describe("loadSingleton", () => {
  it("returns the one record with its values", async () => {
    vi.mocked(listAllPages).mockResolvedValue([{ id: S1 }] as never)
    vi.mocked(authedRequest).mockResolvedValue(
      detail({ id: S1, draft: { data: { suspended: false } } as never }),
    )

    await expect(loadSingleton("site-settings")).resolves.toMatchObject({
      record: { id: S1 },
      values: { suspended: false },
    })
  })

  it("fails clearly when the singleton has not been seeded", async () => {
    vi.mocked(listAllPages).mockResolvedValue([] as never)

    await expect(loadSingleton("site-settings")).rejects.toMatchObject({
      status: 404,
      code: "not_found",
    })
    expect(authedRequest).not.toHaveBeenCalled()
  })
})

describe("loadSections", () => {
  it("keys each section by the editor's route key and looks it up by the wire key", async () => {
    vi.mocked(listAllPages).mockResolvedValue([{ id: S1 }, { id: S2 }] as never)
    vi.mocked(authedRequest).mockImplementation(async (path: string) => {
      const id = path.endsWith(`/${S1}`) ? S1 : S2
      const wireKey = id === S1 ? "proof_figures" : "hero"

      return detail({
        id,
        draft: {
          version_number: 3,
          data: { payload: { section_key: wireKey, heading: wireKey } },
        } as never,
      })
    })

    const sections = (await loadSections()) as Record<
      string,
      { values: Record<string, unknown>; meta: { status: string; revision: number } }
    >

    expect(Object.keys(sections).sort()).toEqual(["hero", "proof"])
    expect(sections.proof.values).toMatchObject({ heading: "proof_figures" })
    expect(sections.hero.meta).toMatchObject({ status: "unpublished_changes", revision: 3 })
  })

  it("omits a section the editor does not know", async () => {
    vi.mocked(listAllPages).mockResolvedValue([{ id: S1 }, { id: S2 }] as never)
    vi.mocked(authedRequest)
      .mockResolvedValueOnce(
        detail({ id: S1, draft: { data: { payload: { section_key: "mystery" } } } as never }),
      )
      .mockResolvedValueOnce(detail({ id: S2, draft: { data: { payload: {} } } as never }))

    await expect(loadSections()).resolves.toEqual({})
  })
})

describe("saveDraft", () => {
  it("sends the version pointer and blanks unset optional strings", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await saveDraft(
      "projects",
      P1,
      { title: "Leaf", summary: "   ", seo: { description: "" } },
      "v1",
    )

    expect(authedRequest).toHaveBeenCalledWith(`/admin/content/projects/${P1}/draft`, {
      method: "PUT",
      body: {
        data: { title: "Leaf", summary: null, seo: { description: null } },
        expected_version_id: "v1",
      },
    })
  })

  it("nulls empty strings inside array and nested payloads too", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await saveDraft("projects", P1, { tags: ["Leaf", "  "], seo: { description: "" } }, null)

    expect(authedRequest).toHaveBeenCalledWith(`/admin/content/projects/${P1}/draft`, {
      method: "PUT",
      body: {
        data: { tags: ["Leaf", null], seo: { description: null } },
        expected_version_id: null,
      },
    })
  })
})

describe("project media order", () => {
  it("derives sort_order from the row order so (role, sort_order) stays unique", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await saveDraft(
      "projects",
      P1,
      {
        media: [
          { media_id: A, role: "screenshot" },
          { media_id: B, role: "screenshot" },
        ],
      },
      null,
    )

    expect(authedRequest).toHaveBeenCalledWith(`/admin/content/projects/${P1}/draft`, {
      method: "PUT",
      body: {
        data: {
          media: [
            { media_id: A, role: "screenshot", sort_order: 0 },
            { media_id: B, role: "screenshot", sort_order: 1 },
          ],
        },
        expected_version_id: null,
      },
    })
  })

  it("leaves a non-project collection's rows untouched", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await saveDraft("services", P1, { media: [{ media_id: A }] }, null)

    expect(authedRequest).toHaveBeenCalledWith(`/admin/content/services/${P1}/draft`, {
      method: "PUT",
      body: { data: { media: [{ media_id: A }] }, expected_version_id: null },
    })
  })

  it("applies the same order when creating a project", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await createContent(
      "projects",
      { collection: "projects", media: [{ media_id: A, role: "cover" }] },
      "leaf-refit",
    )

    expect(authedRequest).toHaveBeenCalledWith(`/admin/content/projects`, {
      method: "POST",
      body: {
        data: { collection: "projects", media: [{ media_id: A, role: "cover", sort_order: 0 }] },
        slug: "leaf-refit",
        kind: null,
      },
    })
  })
})
