import type { Role } from "@/config/navigation"
import type { ApiSchemas } from "@/lib/api/types"

export type SessionUser = {
  id: string
  name: string
  email: string
  role: Role
  initials: string
}

export function roleLabel(role: Role): string {
  return role === "admin" ? "Admin" : "Editor"
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"

  const first = parts[0]?.[0] ?? ""
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : ""
  return `${first}${last}`.toUpperCase()
}

export function toSessionUser(user: ApiSchemas["User"]): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "Admin" ? "admin" : "editor",
    initials: initials(user.name),
  }
}

/** Local preview only; never returned when a real session exists. */
export const PREVIEW_USER: SessionUser = {
  id: "00000000-0000-0000-0000-000000000000",
  name: "Sandesh Thapa",
  email: "sandesh@leafclutch.co.uk",
  role: "admin",
  initials: "ST",
}
