import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const session = vi.hoisted(() => ({ role: "admin" as "admin" | "editor" }))

vi.mock("next/navigation", () => ({ usePathname: () => "/projects" }))
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    id: "u1",
    name: "Sandesh Thapa",
    email: "sandesh@leafclutch.co.uk",
    role: session.role,
    initials: "ST",
  }),
}))

import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

function renderSidebar(role: "admin" | "editor") {
  session.role = role

  return render(
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>,
  )
}

describe("AppSidebar", () => {
  it("links every screen an Admin can open", () => {
    renderSidebar("admin")

    for (const [label, href] of [
      ["Dashboard", "/"],
      ["Projects", "/projects"],
      ["Media", "/media"],
      ["Enquiries", "/enquiries"],
      ["Users", "/users"],
      ["Audit log", "/audit"],
    ]) {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href)
    }
  })

  it("hides Admin-only screens from an Editor", () => {
    renderSidebar("editor")

    expect(screen.getByRole("link", { name: "Projects" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument()
  })

  it("names the product and the build", () => {
    renderSidebar("admin")

    expect(screen.getByRole("link", { name: /Leafclutch/ })).toHaveAttribute("href", "/")
    expect(screen.getByText("Foundation build")).toBeInTheDocument()
  })
})
