import { createHash } from "node:crypto"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  requireApiSessionUser: vi.fn(),
  requestMediaUpload: vi.fn(),
  completeMediaUpload: vi.fn(),
}))

vi.mock("@/lib/auth/server", () => ({
  requireApiSessionUser: h.requireApiSessionUser,
  setAdminSessionFromResponse: vi.fn(),
}))
vi.mock("@/lib/api/media", () => ({
  requestMediaUpload: h.requestMediaUpload,
  completeMediaUpload: h.completeMediaUpload,
}))

import { POST } from "@/app/api/admin/media/upload/route"
import { ApiError } from "@/lib/api/errors"

const BASE = "https://admin.leafclutch.test"
const UPLOAD_PATH = "/api/admin/media/upload"
const MAX_UPLOAD = 10 * 1024 * 1024
const MAX_BODY = MAX_UPLOAD + 256 * 1024

type MakeRequest = {
  origin?: string | null
  contentLength?: number | null
  form?: FormData
}

// A real PNG signature, so the route's magic-byte sniff accepts it.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])

/** A PNG signature plus an IHDR, so the parser reads width and height. */
function pngHeader(width: number, height: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function makeRequest({ origin = BASE, contentLength = 1024, form }: MakeRequest = {}) {
  const headers: Record<string, string> = {}
  if (origin !== null) headers.origin = origin
  if (contentLength !== null) headers["content-length"] = String(contentLength)

  const request = new Request(`${BASE}${UPLOAD_PATH}`, { method: "POST", headers })
  const formData = vi.spyOn(request, "formData")
  if (form) formData.mockResolvedValue(form)
  else formData.mockRejectedValue(new Error("body must not be read"))

  return { request, formData }
}

function validForm(
  bytes: BlobPart = PNG,
  options: { visibility?: string; alt?: string | null } = {},
) {
  const form = new FormData()
  form.set("file", new File([bytes], "cat.png", { type: "image/png" }))
  form.set("visibility", options.visibility ?? "public")
  if (options.alt !== null) form.set("alt_text", options.alt ?? "A cat")
  return form
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", BASE)
  h.requireApiSessionUser.mockResolvedValue({ id: "user-1" })
  h.requestMediaUpload.mockResolvedValue({
    upload_url: "https://storage.test/put/object",
    method: "PUT",
    headers: { "content-type": "image/png" },
    bucket: "media",
    object_key: "object.png",
  })
  h.completeMediaUpload.mockResolvedValue({ id: "media-1" })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("media upload route guards run before the body is read (A-2)", () => {
  it("rejects a missing Origin without authenticating or parsing", async () => {
    const { request, formData } = makeRequest({ origin: null, form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(403)
    expect(h.requireApiSessionUser).not.toHaveBeenCalled()
    expect(formData).not.toHaveBeenCalled()
  })

  it("rejects a foreign Origin without parsing", async () => {
    const { request, formData } = makeRequest({ origin: "https://evil.test", form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(403)
    expect(formData).not.toHaveBeenCalled()
  })

  it("returns a JSON 401 before reading the body when the session has ended", async () => {
    h.requireApiSessionUser.mockRejectedValue(
      new ApiError({ status: 401, code: "invalid_token", message: "Sign in again to continue." }),
    )
    const { request, formData } = makeRequest({ form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({ error: { code: "unauthenticated" } })
    expect(h.requireApiSessionUser).toHaveBeenCalledTimes(1)
    expect(formData).not.toHaveBeenCalled()
  })

  it("rejects an oversized declared Content-Length before reading the body", async () => {
    const { request, formData } = makeRequest({
      contentLength: MAX_BODY + 1,
      form: validForm(),
    })

    const response = await POST(request)

    expect(response.status).toBe(413)
    expect(formData).not.toHaveBeenCalled()
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })

  it("rejects a body with no declared length before reading it", async () => {
    const { request, formData } = makeRequest({ contentLength: null, form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(413)
    expect(formData).not.toHaveBeenCalled()
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })
})

describe("media upload validates the parsed file (A-2)", () => {
  it("rejects a form with no file", async () => {
    const { request } = makeRequest({ form: new FormData() })

    const response = await POST(request)

    expect(response.status).toBe(422)
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })

  it("rejects a file larger than 10 MB", async () => {
    const form = new FormData()
    const file = new File(["x"], "huge.png", { type: "image/png" })
    Object.defineProperty(file, "size", { value: MAX_UPLOAD + 1 })
    form.set("file", file)

    const { request } = makeRequest({ form })

    const response = await POST(request)

    expect(response.status).toBe(413)
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })

  it("requires alt text for a public image", async () => {
    const { request } = makeRequest({ form: validForm("abc", { alt: null }) })

    const response = await POST(request)

    expect(response.status).toBe(422)
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })

  it("rejects a file whose bytes are not an allowed type", async () => {
    const form = new FormData()
    form.set(
      "file",
      new File(["<html><script>alert(1)</script>"], "evil.png", { type: "image/png" }),
    )
    form.set("visibility", "public")
    form.set("alt_text", "Evil")

    const { request } = makeRequest({ form })

    const response = await POST(request)

    expect(response.status).toBe(422)
    expect(h.requestMediaUpload).not.toHaveBeenCalled()
  })

  it("records the image's own dimensions", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal("fetch", fetchMock)

    const response = await POST(makeRequest({ form: validForm(pngHeader(1200, 800)) }).request)

    expect(response.status).toBe(201)
    expect(h.completeMediaUpload).toHaveBeenCalledWith(
      expect.objectContaining({ width: 1200, height: 800 }),
    )
  })

  it("uploads a valid public file and records it", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal("fetch", fetchMock)

    const { request } = makeRequest({ form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(201)

    const checksum = createHash("sha256").update(PNG).digest("hex")

    expect(h.requestMediaUpload).toHaveBeenCalledWith({
      filename: "cat.png",
      mime_type: "image/png",
      byte_size: PNG.length,
      visibility: "public",
      alt_text: "A cat",
    })
    const [uploadUrl, uploadInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(uploadUrl).toBe("https://storage.test/put/object")
    expect(uploadInit.method).toBe("PUT")
    expect(uploadInit.headers).toEqual({ "content-type": "image/png" })
    expect(Array.from(uploadInit.body as Uint8Array)).toEqual(Array.from(PNG))
    expect(h.completeMediaUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        bucket: "media",
        object_key: "object.png",
        original_filename: "cat.png",
        byte_size: PNG.length,
        checksum,
        visibility: "public",
        alt_text: "A cat",
      }),
    )
  })
})

describe("media upload preserves the real API status (A-2 error masking)", () => {
  it("returns 401 rather than flattening it to 400", async () => {
    h.requestMediaUpload.mockRejectedValue(
      new ApiError({ status: 401, code: "unauthenticated", message: "Sign in again." }),
    )
    const { request } = makeRequest({ form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(401)
  })

  it("returns 400 for an unexpected failure", async () => {
    h.requestMediaUpload.mockRejectedValue(new Error("boom"))
    const { request } = makeRequest({ form: validForm() })

    const response = await POST(request)

    expect(response.status).toBe(400)
  })
})
