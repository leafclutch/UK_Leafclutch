import { createHash } from "node:crypto"

import { NextResponse } from "next/server"

import { describeApiError, isApiError } from "@/lib/api/errors"
import { completeMediaUpload, requestMediaUpload } from "@/lib/api/media"
import { invalidateTag } from "@/lib/actions/revalidate"
import { authError, sameOrigin } from "@/lib/auth/route-helpers"
import { requireApiSessionUser } from "@/lib/auth/server"
import { MEDIA_TAG } from "@/lib/cache-tags"
import { imageDimensions, sniffMediaType } from "@/lib/media-types"

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
// Multipart framing adds a little overhead on top of the file itself.
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 256 * 1024

/**
 * Upload a file through the signed Storage URL.
 *
 * A route handler, not a server action: server actions cap the request body
 * at 1 MB, and public images may be up to 10 MB. Authentication (including
 * aal2) and the same-origin check run before any of the body is read, so an
 * anonymous request cannot force the server to buffer a large upload.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return authError(403, "forbidden", "This request came from another site.")
  }

  // A JSON 401 rather than a redirect: this route is called with `fetch`, so a
  // redirect would land the caller on the login HTML and fail its JSON parse.
  try {
    await requireApiSessionUser()
  } catch (error) {
    const presentation = describeApiError(error)
    const status = isApiError(error) && error.status ? error.status : 401

    return NextResponse.json(
      { error: { code: presentation.kind, message: presentation.description } },
      { status },
    )
  }

  const declared = request.headers.get("content-length")
  const declaredLength = declared === null ? Number.NaN : Number(declared)
  // Reject a body we cannot bound: with no length, `formData()` would buffer the
  // whole request into memory before the file size is checked.
  if (!Number.isFinite(declaredLength) || declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: {
          code: "payload_too_large",
          message: "That file is too large. The limit is 10 MB.",
        },
      },
      { status: 413 },
    )
  }

  try {
    const form = await request.formData()
    const file = form.get("file")
    const visibility = form.get("visibility") === "private" ? "private" : "public"
    const alt = form.get("alt_text")
    const altText = typeof alt === "string" && alt.trim().length > 0 ? alt.trim() : null

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: { code: "validation_error", message: "Choose a file to upload." } },
        { status: 422 },
      )
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "payload_too_large",
            message: "That file is too large. The limit is 10 MB.",
          },
        },
        { status: 413 },
      )
    }

    if (visibility === "public" && !altText) {
      return NextResponse.json(
        {
          error: {
            code: "validation_error",
            message: "Describe the image before uploading it.",
          },
        },
        { status: 422 },
      )
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    // Trust the bytes, not the client-declared type: reject anything whose magic
    // signature is not an accepted image or PDF.
    const mimeType = sniffMediaType(bytes)
    if (!mimeType) {
      return NextResponse.json(
        {
          error: {
            code: "validation_error",
            message: "Choose a JPEG, PNG, WebP, AVIF image or a PDF.",
          },
        },
        { status: 422 },
      )
    }

    const checksum = createHash("sha256").update(bytes).digest("hex")
    // The contract stores width/height as client assertions; read them from the
    // bytes for images, and leave a PDF's null.
    const dimensions = imageDimensions(bytes, mimeType)

    const target = await requestMediaUpload({
      filename: file.name,
      mime_type: mimeType,
      byte_size: file.size,
      visibility,
      alt_text: altText,
    })

    const upload = await fetch(target.upload_url, {
      method: target.method,
      headers: target.headers,
      body: bytes,
    })

    if (!upload.ok) {
      return NextResponse.json(
        { error: { code: "dependency_unavailable", message: "Storage did not accept the file." } },
        { status: 503 },
      )
    }

    const media = await completeMediaUpload({
      bucket: target.bucket,
      object_key: target.object_key,
      original_filename: file.name,
      mime_type: mimeType,
      byte_size: file.size,
      checksum,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
      alt_text: altText,
      visibility,
    })

    invalidateTag(MEDIA_TAG)

    return NextResponse.json(media, { status: 201 })
  } catch (error) {
    const presentation = describeApiError(error)
    const status = isApiError(error) && error.status ? error.status : 400

    return NextResponse.json(
      { error: { code: presentation.kind, message: presentation.description } },
      { status },
    )
  }
}
