import { describe, expect, it } from "vitest"

import { findNavItem, isActivePath, navForRole, navGroups } from "@/config/navigation"

describe("navForRole", () => {
  it("keeps only the items a role may see and drops empty groups", () => {
    const editor = navForRole("editor")

    expect(editor.every((group) => group.items.length > 0)).toBe(true)
    expect(
      editor.flatMap((group) => group.items).every((item) => item.roles.includes("editor")),
    ).toBe(true)
  })

  it("shows an Admin at least everything an Editor sees", () => {
    const editorHrefs = navForRole("editor").flatMap((group) =>
      group.items.map((item) => item.href),
    )
    const adminHrefs = navForRole("admin").flatMap((group) => group.items.map((item) => item.href))

    for (const href of editorHrefs) expect(adminHrefs).toContain(href)
  })

  it("never mutates the shared groups", () => {
    const before = navGroups.map((group) => group.items.length)

    navForRole("editor")

    expect(navGroups.map((group) => group.items.length)).toEqual(before)
  })
})

describe("isActivePath", () => {
  it("matches the root only exactly", () => {
    expect(isActivePath("/", "/")).toBe(true)
    expect(isActivePath("/projects", "/")).toBe(false)
  })

  it("matches a screen and its detail routes", () => {
    expect(isActivePath("/projects", "/projects")).toBe(true)
    expect(isActivePath("/projects/abc", "/projects")).toBe(true)
  })

  it("does not match a path that merely starts with the same letters", () => {
    expect(isActivePath("/projectors", "/projects")).toBe(false)
  })
})

describe("findNavItem", () => {
  it("finds the item and its group for an exact path", () => {
    const found = findNavItem("/projects")

    expect(found?.item.title).toBe("Projects")
    expect(found?.group.label).toBeTruthy()
  })

  it("attributes a detail route to the longest matching parent", () => {
    const found = findNavItem("/projects/11111111-1111-4111-8111-111111111111")

    expect(found?.item.href).toBe("/projects")
  })

  it("returns null for a path outside the navigation", () => {
    expect(findNavItem("/no-such-screen")).toBeNull()
  })
})
