/** The file types the media library accepts, shared by the picker and the upload route. */
export const ACCEPTED_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
] as const

export type AcceptedMediaType = (typeof ACCEPTED_MEDIA_TYPES)[number]

/** Whether a declared type is one the library accepts (client-side pre-check). */
export function isAcceptedMediaType(value: string): value is AcceptedMediaType {
  return ACCEPTED_MEDIA_TYPES.some((type) => type === value)
}

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|avif)$/i
const PDF_EXTENSION = /\.pdf$/i
const ACCEPTED_IMAGE_TYPES = ACCEPTED_MEDIA_TYPES.filter((type) => type !== "application/pdf")

/**
 * Whether a chosen file is an image by MIME type or extension.
 *
 * Browsers can report an empty `File.type` (for example a file from a network
 * share), so the extension is a needed fallback — otherwise the alt-text field
 * never appears and the upload fails with no way to enter it.
 */
export function isImageMedia(file: { name: string; type: string }): boolean {
  return ACCEPTED_IMAGE_TYPES.some((type) => type === file.type) || IMAGE_EXTENSIONS.test(file.name)
}

/** Whether a chosen file is a PDF by MIME type or extension. */
export function isPdfMedia(file: { name: string; type: string }): boolean {
  return file.type === "application/pdf" || PDF_EXTENSION.test(file.name)
}

export type ImageDimensions = { width: number; height: number }

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let result = ""

  for (let index = 0; index < length; index += 1)
    result += String.fromCharCode(bytes[offset + index])

  return result
}

function uint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function uint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function uint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16)
}

function uint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  )
}

function pngDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 24) return null

  // IHDR width then height, big-endian, at offsets 16 and 20.
  return { width: uint32BE(bytes, 16), height: uint32BE(bytes, 20) }
}

function jpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  let offset = 2

  while (offset < bytes.length - 8) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }

    const marker = bytes[offset + 1]

    // SOF0–SOF15 carry the frame size (excluding DHT, JPG and DAC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: uint16BE(bytes, offset + 5), width: uint16BE(bytes, offset + 7) }
    }

    // Standalone markers carry no length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }

    const length = uint16BE(bytes, offset + 2)
    if (length < 2) return null
    offset += 2 + length
  }

  return null
}

function webpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 30) return null

  const chunk = ascii(bytes, 12, 4)

  if (chunk === "VP8X") {
    // Extended: 24-bit canvas width-1 and height-1 after the 4-byte flags.
    return { width: 1 + uint24LE(bytes, 24), height: 1 + uint24LE(bytes, 27) }
  }

  if (chunk === "VP8L") {
    const b1 = bytes[21]
    const b2 = bytes[22]
    const b3 = bytes[23]
    const b4 = bytes[24]

    return {
      width: 1 + (b1 | ((b2 & 0x3f) << 8)),
      height: 1 + (((b2 & 0xc0) >> 6) | (b3 << 2) | ((b4 & 0x0f) << 10)),
    }
  }

  if (chunk === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null

    return { width: uint16LE(bytes, 26) & 0x3fff, height: uint16LE(bytes, 28) & 0x3fff }
  }

  return null
}

function avifDimensions(bytes: Uint8Array): ImageDimensions | null {
  // Find the `ispe` box: fourcc, version+flags, width, height (all 4 bytes).
  for (let offset = 4; offset + 16 <= bytes.length; offset += 1) {
    if (ascii(bytes, offset, 4) === "ispe") {
      return { width: uint32BE(bytes, offset + 8), height: uint32BE(bytes, offset + 12) }
    }
  }

  return null
}

/** Pixel dimensions from the image header, or null for a PDF or an unknown shape. */
export function imageDimensions(bytes: Uint8Array, mime: string): ImageDimensions | null {
  switch (mime) {
    case "image/png":
      return pngDimensions(bytes)
    case "image/jpeg":
      return jpegDimensions(bytes)
    case "image/webp":
      return webpDimensions(bytes)
    case "image/avif":
      return avifDimensions(bytes)
    default:
      return null
  }
}

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false

  return signature.every((byte, index) => bytes[offset + index] === byte)
}

/**
 * The type a file's leading bytes actually are, or null when they match no
 * accepted type. The declared `File.type` is client-supplied, so the route
 * trusts the bytes instead.
 */
export function sniffMediaType(bytes: Uint8Array): AcceptedMediaType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png"
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp"
  }
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = String.fromCharCode(...bytes.slice(8, 12))
    if (brand === "avif" || brand === "avis") return "image/avif"
  }
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return "application/pdf"

  return null
}
