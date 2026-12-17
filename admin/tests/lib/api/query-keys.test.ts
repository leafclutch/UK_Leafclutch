import { describe, expect, it } from "vitest"

import { queryKeys } from "@/lib/api/query-keys"

describe("query keys", () => {
  it("namespaces each resource so an invalidation cannot cross over", () => {
    expect(queryKeys.content.all).toEqual(["content"])
    expect(queryKeys.media.all).toEqual(["media"])
    expect(queryKeys.enquiries.all).toEqual(["enquiries"])
    expect(queryKeys.users.all).toEqual(["users"])
    expect(queryKeys.approvals.all).toEqual(["approvals"])
    expect(queryKeys.audit.all).toEqual(["audit"])
  })

  it("starts every list key with the list marker", () => {
    expect(queryKeys.content.lists()).toEqual(["content", "list"])
    expect(queryKeys.media.lists()).toEqual(["media", "list"])
    expect(queryKeys.enquiries.lists()).toEqual(["enquiries", "list"])
    expect(queryKeys.users.lists()).toEqual(["users", "list"])
    expect(queryKeys.approvals.lists()).toEqual(["approvals", "list"])
    expect(queryKeys.audit.lists()).toEqual(["audit", "list"])
  })

  it("scopes a content list to its collection and filters", () => {
    expect(queryKeys.content.list("projects", {})).toEqual(["content", "list", "projects", {}])
    expect(queryKeys.content.list("projects", { q: "leaf" })).toEqual([
      "content",
      "list",
      "projects",
      { q: "leaf" },
    ])
  })

  it("starts a new entry when the filter changes", () => {
    expect(queryKeys.media.list({ q: "a" })).not.toEqual(queryKeys.media.list({ q: "b" }))
  })

  it("nests detail, version and signed-url keys under their parent", () => {
    const detail = queryKeys.content.detail("projects", "p1")

    expect(detail).toEqual(["content", "detail", "projects", "p1"])
    expect(queryKeys.content.versions("projects", "p1")).toEqual([...detail, "versions"])
    expect(queryKeys.content.version("projects", "p1", "v2")).toEqual([...detail, "versions", "v2"])
    expect(queryKeys.media.signedUrl("m1")).toEqual(["media", "detail", "m1", "signed-url"])
  })

  it("keys the session user once per app", () => {
    expect(queryKeys.auth.me).toEqual(["auth", "me"])
    expect(queryKeys.pickers.all).toEqual(["pickers"])
  })
})
