import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { readSupabaseAccessToken } from "@/lib/auth/server"
import { ApiError } from "@/lib/api/errors"
import { authedRequest, fetchPage, listAllPages } from "@/lib/api/server"

vi.mock("@/lib/auth/server", () => ({
  readSupabaseAccessToken: vi.fn(),
}))

const fetchMock = vi.fn()

type Page<T> = { items: T[]; next_cursor: string | null }

function jsonPage<T>(page: Page<T>): Response {
  return new Response(JSON.stringify(page), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })
}

function urlOf(call: number): URL {
  return new URL(String(fetchMock.mock.calls[call]?.[0]))
}

beforeEach(() => {
  vi.stubEnv("API_ORIGIN", "https://api.leafclutch.test")
  vi.mocked(readSupabaseAccessToken).mockResolvedValue("token-123")
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("authedRequest", () => {
  it("sends the session token as a bearer header", async () => {
    fetchMock.mockResolvedValue(jsonPage({ items: [], next_cursor: null }))

    await authedRequest("/admin/content/projects")

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-123")
  })

  it("treats a missing token as an ended session", async () => {
    vi.mocked(readSupabaseAccessToken).mockResolvedValue(null)

    await expect(authedRequest("/admin/content/projects")).rejects.toMatchObject({
      status: 401,
      code: "invalid_token",
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("fetchPage", () => {
  it("sets the limit and only the filters that have a value", async () => {
    fetchMock.mockResolvedValue(jsonPage({ items: [], next_cursor: null }))

    await fetchPage("/admin/media", { q: "leaf", visibility: undefined }, null)

    const url = urlOf(0)
    expect(url.pathname).toBe("/api/v1/admin/media")
    expect(url.searchParams.get("limit")).toBe("20")
    expect(url.searchParams.get("q")).toBe("leaf")
    expect(url.searchParams.has("visibility")).toBe(false)
    expect(url.searchParams.has("cursor")).toBe(false)
  })

  it("forwards a cursor and a custom limit, and renames the response cursor", async () => {
    fetchMock.mockResolvedValue(jsonPage({ items: [{ id: "a" }], next_cursor: "next-1" }))

    const page = await fetchPage("/admin/media", {}, "cursor-0", 5)

    expect(urlOf(0).searchParams.get("cursor")).toBe("cursor-0")
    expect(urlOf(0).searchParams.get("limit")).toBe("5")
    expect(page).toEqual({ items: [{ id: "a" }], nextCursor: "next-1" })
  })
})

describe("listAllPages", () => {
  it("walks every cursor page and concatenates the items", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonPage({ items: [{ id: "1" }], next_cursor: "c1" }))
      .mockResolvedValueOnce(jsonPage({ items: [{ id: "2" }], next_cursor: null }))

    const items = await listAllPages<{ id: string }>("/admin/content/projects")

    expect(items).toEqual([{ id: "1" }, { id: "2" }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(urlOf(0).searchParams.get("limit")).toBe("100")
    expect(urlOf(1).searchParams.get("cursor")).toBe("c1")
  })

  it("stops after one request when the cursor is null", async () => {
    fetchMock.mockResolvedValue(jsonPage({ items: [], next_cursor: null }))

    await listAllPages("/admin/enquiries")

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("propagates an API error rather than returning a partial list", async () => {
    fetchMock.mockResolvedValueOnce(jsonPage({ items: [{ id: "1" }], next_cursor: "c1" }))
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "internal_error", message: "The service is unavailable." },
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      ),
    )

    await expect(listAllPages("/admin/enquiries")).rejects.toBeInstanceOf(ApiError)
  })
})
