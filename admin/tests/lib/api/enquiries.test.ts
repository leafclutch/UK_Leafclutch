import { beforeEach, describe, expect, it, vi } from "vitest"

import { authedRequest, authedRequestText, fetchPage, listAllPages } from "@/lib/api/server"
import {
  addEnquiryNote,
  deleteEnquiry,
  exportEnquiries,
  listEnquiries,
  listEnquiryPage,
  patchEnquiry,
  readEnquiry,
} from "@/lib/api/enquiries"

vi.mock("@/lib/api/server", () => ({
  authedRequest: vi.fn(),
  authedRequestText: vi.fn(),
  fetchPage: vi.fn(),
  listAllPages: vi.fn(),
}))

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const E1 = "11111111-1111-4111-8111-111111111111"
const E2 = "22222222-2222-4222-8222-222222222222"

beforeEach(() => {
  vi.mocked(authedRequest).mockReset()
  vi.mocked(authedRequestText).mockReset()
  vi.mocked(fetchPage).mockReset()
  vi.mocked(listAllPages).mockReset()
})

describe("enquiry reads", () => {
  it("hydrates every row of a page with its detail read", async () => {
    vi.mocked(fetchPage).mockResolvedValue({
      items: [{ id: E1 }, { id: E2 }],
      nextCursor: "c1",
    })
    vi.mocked(authedRequest).mockImplementation(async (path: string) => ({
      id: path.split("/").pop(),
    }))

    const page = await listEnquiryPage({ status: "New", q: "leaf" }, "cursor-0")

    expect(page).toEqual({ items: [{ id: E1 }, { id: E2 }], nextCursor: "c1" })
    expect(fetchPage).toHaveBeenCalledWith(
      "/admin/enquiries",
      { status: "New", q: "leaf", from: undefined, to: undefined },
      "cursor-0",
    )
    expect(authedRequest).toHaveBeenCalledWith(`/admin/enquiries/${E1}`)
  })

  it("reads every enquiry across pages", async () => {
    vi.mocked(listAllPages).mockResolvedValue([{ id: E1 }] as never)
    vi.mocked(authedRequest).mockResolvedValue({ id: E1 } as never)

    await expect(listEnquiries()).resolves.toEqual([{ id: E1 }])
  })

  it("reads one enquiry and patches its status", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await readEnquiry(E1)
    await patchEnquiry(E1, { status: "Closed" })

    expect(authedRequest).toHaveBeenNthCalledWith(1, `/admin/enquiries/${E1}`)
    expect(authedRequest).toHaveBeenNthCalledWith(2, `/admin/enquiries/${E1}`, {
      method: "PATCH",
      body: { status: "Closed" },
    })
  })

  it("adds a note and deletes an enquiry", async () => {
    vi.mocked(authedRequest).mockResolvedValue({} as never)

    await addEnquiryNote(E1, "Called back")
    await deleteEnquiry(E1)

    expect(authedRequest).toHaveBeenNthCalledWith(1, `/admin/enquiries/${E1}/notes`, {
      method: "POST",
      body: { body: "Called back" },
    })
    expect(authedRequest).toHaveBeenNthCalledWith(2, `/admin/enquiries/${E1}`, {
      method: "DELETE",
    })
  })
})

describe("exportEnquiries", () => {
  function respond(text: string, disposition: string | null) {
    vi.mocked(authedRequestText).mockResolvedValue({ text, contentType: "text/csv", disposition })
  }

  it("sends only the filters that are set", async () => {
    respond("id\n", 'attachment; filename="enquiries.csv"')

    await exportEnquiries({ status: "New", q: "leaf", from: "2026-12-01", to: undefined })

    expect(authedRequestText).toHaveBeenCalledWith(
      "/admin/enquiries/export?status=New&q=leaf&from=2026-12-01",
    )
  })

  it("calls the bare export path with no filters", async () => {
    respond("id\n", null)

    await exportEnquiries()

    expect(authedRequestText).toHaveBeenCalledWith("/admin/enquiries/export")
  })

  it("reads the filename from the disposition header", async () => {
    respond("id\n", 'attachment; filename="enquiries-2026-12-03.csv"')

    await expect(exportEnquiries()).resolves.toMatchObject({
      filename: "enquiries-2026-12-03.csv",
    })
  })

  it("falls back to a default filename", async () => {
    respond("id\n", null)

    await expect(exportEnquiries()).resolves.toMatchObject({ filename: "enquiries.csv" })
  })

  it("neutralises a filename that could inject a header", async () => {
    respond("id\n", 'attachment; filename="evil\r\nX-Injected: 1.csv"')

    await expect(exportEnquiries()).resolves.toMatchObject({ filename: "evil__X-Injected__1.csv" })
  })
})
