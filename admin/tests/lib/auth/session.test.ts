import { describe, expect, it } from "vitest"
import { roleLabel, toSessionUser } from "@/lib/auth/session"

const USER = {
  id: "6e4d1f2a-3b4c-4d5e-8f90-123456789abc",
  name: "Sandesh Thapa",
  email: "sandesh@leafclutch.co.uk",
  role: "Admin" as const,
  mfa_enrolled_at: null,
  last_sign_in_at: null,
  last_seen_at: null,
}

describe("session user mapping", () => {
  it("maps the backend role to the UI role", () => {
    expect(toSessionUser(USER).role).toBe("admin")
    expect(toSessionUser({ ...USER, role: "Editor" }).role).toBe("editor")
  })

  it("derives first and last initials", () => {
    expect(toSessionUser(USER).initials).toBe("ST")
    expect(toSessionUser({ ...USER, name: "Prince" }).initials).toBe("P")
  })

  it("labels roles for display", () => {
    expect(roleLabel("admin")).toBe("Admin")
    expect(roleLabel("editor")).toBe("Editor")
  })
})
