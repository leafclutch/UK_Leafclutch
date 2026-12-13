import { beforeEach, describe, expect, it, vi } from "vitest"

import { authedRequest, listAllPages } from "@/lib/api/server"
import { loadPickerRecords } from "@/lib/api/pickers"
import type { ContentItemDetail, ContentItemSummary, Media } from "@/lib/api/types"

vi.mock("@/lib/api/server", () => ({
  authedRequest: vi.fn(),
  listAllPages: vi.fn(),
}))

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const S1 = "11111111-1111-4111-8111-111111111111"
const S2 = "22222222-2222-4222-8222-222222222222"
const C1 = "33333333-3333-4333-8333-333333333333"
const P1 = "44444444-4444-4444-8444-444444444444"
const F1 = "55555555-5555-4555-8555-555555555555"
const T1 = "66666666-6666-4666-8666-666666666666"
const L1 = "77777777-7777-4777-8777-777777777777"
const M1 = "88888888-8888-4888-8888-888888888888"
const M2 = "99999999-9999-4999-8999-999999999999"
const M3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const M4 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

function summary(id: string, collection: ContentItemSummary["collection"]): ContentItemSummary {
  return {
    id,
    collection,
    draft_state: "draft",
    updated_at: "2026-12-03T09:30:00Z",
  } as ContentItemSummary
}

function detail(id: string, data: Record<string, unknown>): ContentItemDetail {
  return { ...summary(id, "projects"), draft: { data } as never } as ContentItemDetail
}

function media(overrides: Partial<Media>): Media {
  return {
    id: M1,
    original_filename: "cat.png",
    mime_type: "image/png",
    visibility: "public",
    deleted_at: null,
    width: 800,
    height: 600,
    ...overrides,
  } as Media
}

const COLLECTION_IDS: Record<string, string[]> = {
  "/admin/content/services": [S1, S2],
  "/admin/content/service-categories": [C1],
  "/admin/content/projects": [P1],
  "/admin/content/proof-items": [F1, T1, L1],
  "/admin/media": [M1],
}

beforeEach(() => {
  vi.mocked(listAllPages).mockReset()
  vi.mocked(listAllPages).mockImplementation(
    async (path: string) =>
      (path === "/admin/media"
        ? [media({})]
        : (COLLECTION_IDS[path] ?? []).map((id) => summary(id, "projects"))) as never,
  )

  const details: Record<string, ContentItemDetail> = {
    [S1]: detail(S1, {
      title: "Roofing",
      short_description: "Tiles and slates",
      category_id: C1,
    }),
    [S2]: detail(S2, { title: "Solar" }),
    [C1]: detail(C1, { name: "Exterior" }),
    [P1]: detail(P1, { title: "Leaf refit", client_need: "Cheaper heat" }),
    [F1]: detail(F1, { payload: { kind: "figure", label: "2.4 MW", value: "Installed" } }),
    [T1]: detail(T1, {
      payload: { kind: "testimonial", attribution_name: "Sandesh", quote: "Brilliant" },
    }),
    [L1]: detail(L1, { payload: { kind: "logo", organisation_name: "Leafclutch" } }),
  }

  vi.mocked(authedRequest).mockReset()
  vi.mocked(authedRequest).mockImplementation(async (path: string) => {
    const id = path.split("/").pop() as string

    return details[id] as never
  })
})

describe("loadPickerRecords", () => {
  it("groups a service by its category name, or Uncategorised", async () => {
    const records = await loadPickerRecords()

    expect(records.service).toEqual([
      { id: S1, title: "Roofing", meta: "Tiles and slates", group: "Exterior" },
      { id: S2, title: "Solar", meta: "", group: "Uncategorised" },
    ])
  })

  it("titles projects and trims the client need", async () => {
    const records = await loadPickerRecords()

    expect(records.project).toEqual([
      { id: P1, title: "Leaf refit", meta: "Cheaper heat", group: "Projects" },
    ])
  })

  it("splits proof items into figures and testimonials, ignoring other kinds", async () => {
    const records = await loadPickerRecords()

    expect(records.proof_figure).toEqual([
      { id: F1, title: "2.4 MW", meta: "Installed", group: "Proof figures" },
    ])
    expect(records.testimonial).toEqual([
      { id: T1, title: "Sandesh", meta: "Brilliant", group: "Testimonials" },
    ])
  })

  it("offers only live public media, labelled by type and size", async () => {
    vi.mocked(listAllPages).mockImplementation(async (path: string) =>
      path === "/admin/media"
        ? ([
            media({ id: M1, original_filename: "cat.png", mime_type: "image/png" }),
            media({
              id: M2,
              original_filename: "deed.pdf",
              mime_type: "application/pdf",
              visibility: "private",
            }),
            media({ id: M3, original_filename: "gone.png", deleted_at: "2026-12-01T00:00:00Z" }),
            media({
              id: M4,
              original_filename: "scan.jpg",
              mime_type: "image/jpeg",
              width: null,
              height: null,
            }),
          ] as never)
        : ((COLLECTION_IDS[path] ?? []).map((id) => summary(id, "projects")) as never),
    )

    const records = await loadPickerRecords()

    expect(records.media).toEqual([
      { id: M1, title: "cat.png", meta: "PNG · 800 × 600", group: "PNG" },
      { id: M4, title: "scan.jpg", meta: "JPEG · —", group: "JPEG" },
    ])
  })
})
