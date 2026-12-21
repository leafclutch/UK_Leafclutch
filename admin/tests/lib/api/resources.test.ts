import { beforeEach, describe, expect, it, vi } from "vitest"

import { authedRequest, authedRequestText, fetchPage, listAllPages } from "@/lib/api/server"
import {
  completeMediaUpload,
  deleteMedia,
  listMedia,
  listMediaPage,
  patchMedia,
  readMedia,
  readMediaUrl,
  requestMediaUpload,
} from "@/lib/api/media"
import {
  createInvite,
  listInvites,
  listUsers,
  patchUser,
  readUser,
  resendInvite,
  resetUserMfa,
  resetUserPassword,
  revokeInvite,
} from "@/lib/api/users"
import { listAudit, listAuditPage } from "@/lib/api/audit"

vi.mock("@/lib/api/server", () => ({
  authedRequest: vi.fn(),
  authedRequestText: vi.fn(),
  fetchPage: vi.fn(),
  listAllPages: vi.fn(),
}))

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const ID = "11111111-1111-4111-8111-111111111111"

beforeEach(() => {
  for (const mock of [authedRequest, authedRequestText, fetchPage, listAllPages]) {
    vi.mocked(mock).mockReset()
    vi.mocked(mock).mockResolvedValue({} as never)
  }
  vi.mocked(listAllPages).mockResolvedValue([] as never)
})

describe("media and user wrapper paths", () => {
  it("builds every media path and verb", async () => {
    await listMedia()
    await listMediaPage({ q: "leaf", visibility: "public" }, "c1")
    await readMedia(ID)
    await patchMedia(ID, { alt_text: "A cat" })
    await deleteMedia(ID)
    await readMediaUrl(ID)
    await requestMediaUpload({ original_filename: "cat.png" } as never)
    await completeMediaUpload({ upload_id: ID } as never)

    expect(listAllPages).toHaveBeenCalledWith("/admin/media")
    expect(fetchPage).toHaveBeenCalledWith(
      "/admin/media",
      { q: "leaf", visibility: "public" },
      "c1",
    )
    expect(vi.mocked(authedRequest).mock.calls).toEqual([
      [`/admin/media/${ID}`],
      [`/admin/media/${ID}`, { method: "PATCH", body: { alt_text: "A cat" } }],
      [`/admin/media/${ID}`, { method: "DELETE" }],
      [`/admin/media/${ID}/signed-url`],
      [`/admin/media/uploads`, { method: "POST", body: { original_filename: "cat.png" } }],
      [`/admin/media`, { method: "POST", body: { upload_id: ID } }],
    ])
  })

  it("builds every user path and verb", async () => {
    await listUsers()
    await readUser(ID)
    await listInvites()
    await createInvite({ email: "a@b.co", role: "Editor" } as never)
    await patchUser(ID, { role: "Admin" })
    await resetUserPassword(ID)
    await resetUserMfa(ID)
    await revokeInvite(ID)
    await resendInvite(ID)

    expect(listAllPages).toHaveBeenNthCalledWith(1, "/admin/users")
    expect(listAllPages).toHaveBeenNthCalledWith(2, "/admin/users/invites", { status: "pending" })
    expect(vi.mocked(authedRequest).mock.calls).toEqual([
      [`/admin/users/${ID}`],
      ["/admin/users/invites", { method: "POST", body: { email: "a@b.co", role: "Editor" } }],
      [`/admin/users/${ID}`, { method: "PATCH", body: { role: "Admin" } }],
      [`/admin/users/${ID}/password-reset`, { method: "POST" }],
      [`/admin/users/${ID}/mfa/reset`, { method: "POST" }],
      [`/admin/users/invites/${ID}`, { method: "DELETE" }],
      [`/admin/users/invites/${ID}/resend`, { method: "POST" }],
    ])
  })

  it("builds the audit paths and only forwards set filters", async () => {
    await listAuditPage({ from: "2026-12-01", to: "2026-12-03" }, "c1")
    await listAudit({ from: "2026-12-01", entity_type: "project", entity_id: ID })

    expect(fetchPage).toHaveBeenCalledWith(
      "/admin/audit",
      {
        from: "2026-12-01",
        to: "2026-12-03",
        actor_id: undefined,
        entity_type: undefined,
        entity_id: undefined,
      },
      "c1",
    )
    expect(listAllPages).toHaveBeenCalledWith("/admin/audit", {
      from: "2026-12-01",
      entity_type: "project",
      entity_id: ID,
    })
  })
})
