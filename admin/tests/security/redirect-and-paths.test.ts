import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  authedRequest: vi.fn(),
  authedRequestText: vi.fn(),
  fetchPage: vi.fn(),
  listAllPages: vi.fn(),
}))

vi.mock("@/lib/api/server", () => ({
  authedRequest: h.authedRequest,
  authedRequestText: h.authedRequestText,
  fetchPage: h.fetchPage,
  listAllPages: h.listAllPages,
}))

import { exportEnquiries } from "@/lib/api/enquiries"
import { readMedia, readMediaUrl } from "@/lib/api/media"

const UUID = "3f2b8c1e-9d4a-4f6b-8e2c-1a7d5b9c0e3f"

beforeEach(() => {
  h.authedRequest.mockResolvedValue({ url: "https://storage.test/file.png" })
  h.authedRequestText.mockResolvedValue({ text: "a,b\n", disposition: null })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe("media ids are validated before interpolation (A-11)", () => {
  it("passes a UUID through unchanged", async () => {
    await readMediaUrl(UUID)

    expect(h.authedRequest).toHaveBeenCalledWith(`/admin/media/${UUID}/signed-url`)
  })

  it("uses the validated path for reads and writes", async () => {
    await readMedia(UUID)

    expect(h.authedRequest).toHaveBeenCalledWith(`/admin/media/${UUID}`)
  })

  it("rejects a traversal id before calling the API", async () => {
    await expect(readMediaUrl("../users")).rejects.toMatchObject({
      status: 400,
      code: "invalid_id",
    })
    await expect(readMedia("..%2fusers")).rejects.toMatchObject({ status: 400 })

    expect(h.authedRequest).not.toHaveBeenCalled()
  })

  it("rejects a non-UUID id", async () => {
    await expect(readMediaUrl("not-a-uuid")).rejects.toMatchObject({ status: 400 })
  })
})

describe("export filenames cannot inject headers (A-12)", () => {
  it("strips CR, LF and other unsafe characters", async () => {
    h.authedRequestText.mockResolvedValue({
      text: "a,b\n",
      disposition: 'attachment; filename="enquiries\r\nX-Injected: 1.csv"',
    })

    const { filename } = await exportEnquiries()

    expect(filename).toBe("enquiries__X-Injected__1.csv")
    expect(filename).not.toMatch(/[\r\n"/\\:]/)
  })

  it("strips path separators", async () => {
    h.authedRequestText.mockResolvedValue({
      text: "a,b\n",
      disposition: 'attachment; filename="../../etc/passwd"',
    })

    const { filename } = await exportEnquiries()

    expect(filename).toBe(".._.._etc_passwd")
    expect(filename).not.toContain("/")
  })

  it("keeps a normal filename", async () => {
    h.authedRequestText.mockResolvedValue({
      text: "a,b\n",
      disposition: 'attachment; filename="enquiries-2026-12-08.csv"',
    })

    const { filename } = await exportEnquiries()

    expect(filename).toBe("enquiries-2026-12-08.csv")
  })

  it("falls back when the backend sends no filename", async () => {
    const { filename } = await exportEnquiries()

    expect(filename).toBe("enquiries.csv")
  })
})
