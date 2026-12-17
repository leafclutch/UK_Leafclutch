import { beforeEach, describe, expect, it, vi } from "vitest"

import { authedRequest, listAllPages } from "@/lib/api/server"
import {
  createApproval,
  listApprovals,
  loadApprovalTargets,
  revokeApproval,
} from "@/lib/api/approvals"
import type { ContentItemDetail, ContentItemSummary } from "@/lib/api/types"

vi.mock("@/lib/api/server", () => ({
  authedRequest: vi.fn(),
  listAllPages: vi.fn(),
}))

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const P1 = "11111111-1111-4111-8111-111111111111"
const P2 = "22222222-2222-4222-8222-222222222222"
const F1 = "33333333-3333-4333-8333-333333333333"
const T1 = "44444444-4444-4444-8444-444444444444"
const L1 = "55555555-5555-4555-8555-555555555555"
const X1 = "66666666-6666-4666-8666-666666666666"
const A1 = "77777777-7777-4777-8777-777777777777"

function summary(overrides: Partial<ContentItemSummary>): ContentItemSummary {
  return {
    id: P1,
    collection: "projects",
    draft_state: "draft",
    draft_version_id: "v2",
    published_version_id: "v1",
    updated_at: "2026-12-03T09:30:00Z",
    ...overrides,
  } as ContentItemSummary
}

function detail(overrides: Partial<ContentItemDetail>): ContentItemDetail {
  return {
    ...summary({}),
    draft: { version_number: 2, data: {} } as never,
    ...overrides,
  } as ContentItemDetail
}

/** Route detail reads by the id in the path. */
function respondWith(details: Record<string, ContentItemDetail>) {
  vi.mocked(authedRequest).mockImplementation(async (path: string) => {
    const id = path.split("/").pop() as string

    return details[id] as never
  })
}

beforeEach(() => {
  vi.mocked(authedRequest).mockReset()
  vi.mocked(listAllPages).mockReset()
  vi.mocked(listAllPages).mockResolvedValue([] as never)
})

describe("approval writes", () => {
  it("lists approvals, filtered only when a status is given", async () => {
    await listApprovals("active")
    await listApprovals()

    expect(listAllPages).toHaveBeenNthCalledWith(1, "/admin/approvals", { status: "active" })
    expect(listAllPages).toHaveBeenNthCalledWith(2, "/admin/approvals", {})
  })

  it("creates and revokes an approval", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await createApproval({ project_version_id: "v2", approved_by: "Client" } as never)
    await revokeApproval(A1)

    expect(authedRequest).toHaveBeenNthCalledWith(1, "/admin/approvals", {
      method: "POST",
      body: { project_version_id: "v2", approved_by: "Client" },
    })
    expect(authedRequest).toHaveBeenNthCalledWith(2, `/admin/approvals/${A1}/revoke`, {
      method: "POST",
      body: {},
    })
  })
})

describe("loadApprovalTargets", () => {
  it("keeps only records with a draft version and lists both version ids", async () => {
    vi.mocked(listAllPages).mockImplementation(async (path: string) =>
      path === "/admin/content/projects"
        ? ([
            summary({ id: P1, draft_version_id: "v2", published_version_id: "v1" }),
            summary({ id: P2, draft_version_id: null }),
          ] as never)
        : ([] as never),
    )
    respondWith({ [P1]: detail({ id: P1, draft: { data: { title: "Roof refit" } } as never }) })

    const targets = await loadApprovalTargets()

    expect(targets).toHaveLength(1)
    expect(targets[0]).toMatchObject({
      id: P1,
      collection: "projects",
      title: "Roof refit",
      versionId: "v2",
      versionIds: ["v2", "v1"],
    })
  })

  it("falls back to a readable title for a project with no name", async () => {
    vi.mocked(listAllPages).mockImplementation(async (path: string) =>
      path === "/admin/content/projects" ? ([summary({ id: P1 })] as never) : ([] as never),
    )
    respondWith({ [P1]: detail({ id: P1, draft: { data: {} } as never }) })

    await expect(loadApprovalTargets()).resolves.toMatchObject([
      { title: "Untitled project", meta: "" },
    ])
  })

  it("titles each proof item by its kind", async () => {
    vi.mocked(listAllPages).mockImplementation(async (path: string) =>
      path === "/admin/content/proof-items"
        ? ([
            summary({ id: F1, collection: "proof-items" }),
            summary({ id: T1, collection: "proof-items" }),
            summary({ id: L1, collection: "proof-items" }),
            summary({ id: X1, collection: "proof-items" }),
          ] as never)
        : ([] as never),
    )
    respondWith({
      [F1]: detail({
        id: F1,
        draft: { data: { payload: { kind: "figure", label: "2.4 MW" } } } as never,
      }),
      [T1]: detail({
        id: T1,
        draft: { data: { payload: { kind: "testimonial", attribution_name: "Sandesh" } } } as never,
      }),
      [L1]: detail({
        id: L1,
        draft: {
          data: { payload: { kind: "logo", organisation_name: "Leafclutch" } },
        } as never,
      }),
      [X1]: detail({ id: X1, draft: { data: { payload: { kind: "other" } } } as never }),
    })

    const targets = await loadApprovalTargets()

    expect(targets.map((target) => target.title)).toEqual([
      "2.4 MW",
      "Sandesh",
      "Leafclutch",
      "Untitled proof item",
    ])
  })

  it("trims a long project context in the metadata line", async () => {
    const context = "a".repeat(70)
    vi.mocked(listAllPages).mockImplementation(async (path: string) =>
      path === "/admin/content/proof-items" ? ([summary({ id: F1 })] as never) : ([] as never),
    )
    respondWith({
      [F1]: detail({
        id: F1,
        draft: {
          data: { payload: { kind: "figure", label: "Figure", context } },
        } as never,
      }),
    })

    const targets = await loadApprovalTargets()

    expect(targets[0].meta).toHaveLength(60)
    expect(targets[0].meta.endsWith("…")).toBe(true)
  })
})
