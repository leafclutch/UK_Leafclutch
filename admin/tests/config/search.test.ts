import { describe, expect, it } from "vitest"

import { navForRole, navGroups } from "@/config/navigation"
import { searchPages, searchPagesForRole } from "@/config/search"

function navHrefs(role: "admin" | "editor"): Set<string> {
  return new Set(navForRole(role).flatMap((group) => group.items.map((item) => item.href)))
}

describe("searchPages", () => {
  it("offers every navigable page exactly once", () => {
    const hrefs = searchPages.map((page) => page.href)

    expect(hrefs).toEqual(navGroups.flatMap((group) => group.items.map((item) => item.href)))
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })

  it("gives every page a title, a group and keywords staff would type", () => {
    for (const page of searchPages) {
      expect(page.title).toBeTruthy()
      expect(page.group).toBeTruthy()
      expect(page.keywords.length).toBeGreaterThan(0)
    }
  })

  it("points every child at its own page so the route stays valid", () => {
    const children = searchPages.flatMap((page) => page.children)

    expect(children.length).toBeGreaterThan(0)
    for (const child of children) {
      expect(child.title).toBeTruthy()
      expect(searchPages.some((page) => page.href === child.href)).toBe(true)
    }
  })
})

describe("searchPagesForRole", () => {
  it("returns nothing a role cannot open", () => {
    for (const role of ["admin", "editor"] as const) {
      const allowed = navHrefs(role)

      for (const page of searchPagesForRole(role)) expect(allowed.has(page.href)).toBe(true)
    }
  })

  it("hides an Admin-only screen from an Editor", () => {
    const adminOnly = navForRole("admin")
      .flatMap((group) => group.items)
      .find((item) => !item.roles.includes("editor"))

    expect(adminOnly).toBeDefined()
    expect(searchPagesForRole("editor").map((page) => page.href)).not.toContain(adminOnly?.href)
    expect(searchPagesForRole("admin").map((page) => page.href)).toContain(adminOnly?.href)
  })

  it("never offers an Editor more than an Admin", () => {
    expect(new Set(navHrefs("editor")).size).toBeLessThanOrEqual(new Set(navHrefs("admin")).size)
    expect(searchPagesForRole("editor").length).toBeLessThanOrEqual(
      searchPagesForRole("admin").length,
    )
  })
})
