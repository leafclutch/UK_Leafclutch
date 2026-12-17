import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const h = vi.hoisted(() => ({
  requireApiSessionUser: vi.fn(),
  exportEnquiries: vi.fn(),
}))

vi.mock("@/lib/auth/server", () => ({ requireApiSessionUser: h.requireApiSessionUser }))
vi.mock("@/lib/api/enquiries", () => ({ exportEnquiries: h.exportEnquiries }))

import { GET } from "@/app/api/admin/enquiries/export/route"
import { ApiError } from "@/lib/api/errors"

const BASE = "https://admin.leafclutch.test"

function request(query = ""): NextRequest {
  return new NextRequest(`${BASE}/api/admin/enquiries/export${query}`)
}

beforeEach(() => {
  h.requireApiSessionUser.mockResolvedValue({ id: "user-1", role: "admin" })
  h.exportEnquiries.mockResolvedValue({ text: "id,status\n1,New", filename: "enquiries.csv" })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe("GET /api/admin/enquiries/export", () => {
  it("returns the CSV with a download disposition", async () => {
    const response = await GET(request("?status=New"))

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8")
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="enquiries.csv"')
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    await expect(response.text()).resolves.toBe("id,status\n1,New")
  })

  it("forwards only the filters it recognises", async () => {
    await GET(request("?status=New&q=leaf&from=2026-12-01&to=2026-12-03"))

    expect(h.exportEnquiries).toHaveBeenCalledWith({
      status: "New",
      q: "leaf",
      from: "2026-12-01",
      to: "2026-12-03",
    })
  })

  it("passes an unrecognised status through as undefined", async () => {
    await GET(request("?status=Bogus"))

    expect(h.exportEnquiries).toHaveBeenCalledWith({
      status: undefined,
      q: undefined,
      from: undefined,
      to: undefined,
    })
  })

  it("refuses an editor", async () => {
    h.requireApiSessionUser.mockResolvedValue({ id: "user-2", role: "editor" })

    const response = await GET(request())

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "forbidden" } })
    expect(h.exportEnquiries).not.toHaveBeenCalled()
  })

  it("turns an export failure into a readable error response at the real status", async () => {
    h.exportEnquiries.mockRejectedValue(
      new ApiError({ status: 503, code: "dependency_unavailable", message: "Down" }),
    )

    const response = await GET(request())

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: "unavailable",
        message: "We could not load or save this right now. Try again in a moment.",
      },
    })
  })

  it("returns the session status, not a redirect, when the session has ended", async () => {
    h.requireApiSessionUser.mockRejectedValue(
      new ApiError({ status: 401, code: "invalid_token", message: "Sign in again." }),
    )

    const response = await GET(request())

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "unauthenticated" } })
  })
})
