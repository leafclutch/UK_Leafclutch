import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError } from "@/lib/api/errors"
import { apiRequest, apiRequestText } from "@/lib/api/http"

const ORIGIN = "https://api.leafclutch.test"
const fetchMock = vi.fn()

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  })
}

function request(): { url: URL; init: RequestInit; headers: Headers } {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]

  return { url: new URL(url), init, headers: new Headers(init.headers) }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("url and header construction", () => {
  it("builds the documented base, stripping any trailing origin slash", async () => {
    vi.stubEnv("API_ORIGIN", `${ORIGIN}/`)
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiRequest("/admin/content/projects")

    expect(request().url.href).toBe(`${ORIGIN}/api/v1/admin/content/projects`)
  })

  it("accepts a path without a leading slash", async () => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiRequest("admin/content/projects")

    expect(request().url.pathname).toBe("/api/v1/admin/content/projects")
  })

  it("sends the bearer token and the BFF secret only when given", async () => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiRequest("/auth/audit", { method: "POST", token: "t1", bffSecret: "s1", body: {} })

    const { headers } = request()
    expect(headers.get("Authorization")).toBe("Bearer t1")
    expect(headers.get("X-BFF-Secret")).toBe("s1")
    expect(headers.get("Accept")).toBe("application/json")
    expect(headers.get("Content-Type")).toBe("application/json")
  })

  it("does not set a content type or body for a request with no payload", async () => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiRequest("/admin/media")

    const { init, headers } = request()
    expect(headers.has("Content-Type")).toBe(false)
    expect(headers.has("Authorization")).toBe(false)
    expect(init.body).toBeUndefined()
    expect(init.method).toBe("GET")
    expect(init.cache).toBe("no-store")
  })

  it("fails as a configuration error when API_ORIGIN is unset", async () => {
    vi.stubEnv("API_ORIGIN", "")

    await expect(apiRequest("/admin/media")).rejects.toMatchObject({
      status: 500,
      code: "configuration_error",
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("response handling", () => {
  beforeEach(() => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
  })

  it("parses a JSON body", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "1" }))

    await expect(apiRequest("/admin/media/1")).resolves.toEqual({ id: "1" })
  })

  it("returns undefined for a 204 with no content", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(apiRequest("/admin/media/1", { method: "DELETE" })).resolves.toBeUndefined()
  })

  it("rejects an empty 2xx body instead of reporting success", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 200 }))

    await expect(apiRequest("/admin/media/1")).rejects.toMatchObject({
      status: 200,
      code: "invalid_response",
    })
  })

  it("rejects a 2xx body that is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>oops</html>", { status: 200 }))

    await expect(apiRequest("/admin/media/1")).rejects.toMatchObject({
      status: 200,
      code: "invalid_response",
    })
  })

  it("maps a caller-cancelled request to request_cancelled, not network_error", async () => {
    fetchMock.mockRejectedValue(new DOMException("The operation was aborted.", "AbortError"))

    await expect(apiRequest("/admin/media")).rejects.toMatchObject({
      status: 0,
      code: "request_cancelled",
    })
  })

  it("turns an error envelope into an ApiError with the request id header", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: { code: "not_found", message: "That media item could not be found." } },
        { status: 404, headers: { "Content-Type": "application/json", "X-Request-ID": "req-9" } },
      ),
    )

    const error = await apiRequest("/admin/media/1").catch((thrown: unknown) => thrown)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: "not_found", requestId: "req-9" })
  })
})

describe("transport failures", () => {
  beforeEach(() => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
  })

  it("maps a rejected fetch to a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))

    await expect(apiRequest("/admin/media")).rejects.toMatchObject({
      status: 0,
      code: "network_error",
    })
  })

  it("maps a timeout abort to request_timeout", async () => {
    fetchMock.mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"))

    await expect(apiRequest("/admin/media")).rejects.toMatchObject({
      status: 0,
      code: "request_timeout",
    })
  })

  it("passes its own abort signal through with the timeout", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))
    const controller = new AbortController()

    await apiRequest("/admin/media", { signal: controller.signal })

    expect((request().init.signal as AbortSignal).aborted).toBe(false)
  })
})

describe("apiRequestText", () => {
  it("exposes the body, content type and disposition for a CSV export", async () => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
    fetchMock.mockResolvedValue(
      new Response("id,name\n1,Leaf", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="enquiries.csv"',
        },
      }),
    )

    await expect(apiRequestText("/admin/enquiries/export")).resolves.toEqual({
      text: "id,name\n1,Leaf",
      contentType: "text/csv; charset=utf-8",
      disposition: 'attachment; filename="enquiries.csv"',
    })
  })

  it("asks for CSV rather than the transport's default JSON", async () => {
    vi.stubEnv("API_ORIGIN", ORIGIN)
    fetchMock.mockResolvedValue(new Response("id\n", { status: 200 }))

    await apiRequestText("/admin/enquiries/export")

    expect(request().headers.get("Accept")).toBe("text/csv")
  })
})
