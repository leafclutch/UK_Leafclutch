import { describe, expect, it } from "vitest"

import {
  imageDimensions,
  isAcceptedMediaType,
  isImageMedia,
  isPdfMedia,
  sniffMediaType,
} from "@/lib/media-types"

const bytes = (values: number[]): Uint8Array => new Uint8Array(values)
const text = (value: string): Uint8Array => new TextEncoder().encode(value)

describe("sniffMediaType", () => {
  it("detects each accepted signature", () => {
    expect(sniffMediaType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg")
    expect(sniffMediaType(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    )

    const webp = new Uint8Array(12)
    webp.set(text("RIFF"))
    webp.set(text("WEBP"), 8)
    expect(sniffMediaType(webp)).toBe("image/webp")

    const avif = new Uint8Array(12)
    avif.set(text("ftyp"), 4)
    avif.set(text("avif"), 8)
    expect(sniffMediaType(avif)).toBe("image/avif")

    expect(sniffMediaType(text("%PDF-1.7"))).toBe("application/pdf")
  })

  it("rejects HTML, SVG and empty input", () => {
    expect(sniffMediaType(text("<html><script>alert(1)</script>"))).toBeNull()
    expect(sniffMediaType(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull()
    expect(sniffMediaType(new Uint8Array())).toBeNull()
  })
})

describe("isAcceptedMediaType", () => {
  it("accepts only the allow-listed declared types", () => {
    expect(isAcceptedMediaType("image/png")).toBe(true)
    expect(isAcceptedMediaType("application/pdf")).toBe(true)
    expect(isAcceptedMediaType("image/svg+xml")).toBe(false)
    expect(isAcceptedMediaType("text/html")).toBe(false)
  })
})

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function jpeg(width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    (height >> 8) & 0xff,
    height & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    0x03,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0xff,
    0xd9,
  ])
}

describe("imageDimensions", () => {
  it("reads PNG and JPEG headers", () => {
    expect(imageDimensions(png(1200, 800), "image/png")).toEqual({ width: 1200, height: 800 })
    expect(imageDimensions(jpeg(640, 480), "image/jpeg")).toEqual({ width: 640, height: 480 })
  })

  it("reads each WebP variant", () => {
    const vp8x = new Uint8Array(30)
    vp8x.set(text("RIFF"))
    vp8x.set(text("WEBP"), 8)
    vp8x.set(text("VP8X"), 12)
    vp8x.set([(1200 - 1) & 0xff, (1200 - 1) >> 8, 0], 24)
    vp8x.set([(800 - 1) & 0xff, (800 - 1) >> 8, 0], 27)
    expect(imageDimensions(vp8x, "image/webp")).toEqual({ width: 1200, height: 800 })

    const vp8 = new Uint8Array(30)
    vp8.set(text("RIFF"))
    vp8.set(text("WEBP"), 8)
    vp8.set(text("VP8 "), 12)
    vp8.set([0x9d, 0x01, 0x2a], 23)
    vp8.set([640 & 0xff, (640 >> 8) & 0x3f, 480 & 0xff, (480 >> 8) & 0x3f], 26)
    expect(imageDimensions(vp8, "image/webp")).toEqual({ width: 640, height: 480 })

    // Lossless: 14-bit width-1 then 14-bit height-1 packed after the 0x2f signature.
    const vp8l = new Uint8Array(30)
    vp8l.set(text("RIFF"))
    vp8l.set(text("WEBP"), 8)
    vp8l.set(text("VP8L"), 12)
    vp8l[20] = 0x2f
    vp8l.set([99, (49 & 0x03) << 6, (49 >> 2) & 0xff, (49 >> 10) & 0x0f], 21)
    expect(imageDimensions(vp8l, "image/webp")).toEqual({ width: 100, height: 50 })
  })

  it("reads an AVIF ispe box", () => {
    const avif = new Uint8Array(24)
    avif.set(text("ispe"), 8)
    const view = new DataView(avif.buffer)
    view.setUint32(16, 1024)
    view.setUint32(20, 768)
    expect(imageDimensions(avif, "image/avif")).toEqual({ width: 1024, height: 768 })
  })

  it("returns null for a PDF, a truncated image and an unknown type", () => {
    expect(imageDimensions(text("%PDF-1.7"), "application/pdf")).toBeNull()
    expect(imageDimensions(new Uint8Array(8), "image/png")).toBeNull()
    expect(imageDimensions(png(10, 10), "image/gif")).toBeNull()
  })
})

describe("isImageMedia / isPdfMedia", () => {
  it("falls back to the extension when the browser omits the MIME type", () => {
    expect(isImageMedia({ name: "photo.JPG", type: "" })).toBe(true)
    expect(isPdfMedia({ name: "report.PDF", type: "" })).toBe(true)
  })

  it("uses the declared MIME type when present", () => {
    expect(isImageMedia({ name: "photo", type: "image/webp" })).toBe(true)
    expect(isPdfMedia({ name: "doc", type: "application/pdf" })).toBe(true)
  })

  it("rejects other types", () => {
    expect(isImageMedia({ name: "vector.svg", type: "image/svg+xml" })).toBe(false)
    expect(isPdfMedia({ name: "notes.txt", type: "text/plain" })).toBe(false)
  })
})
