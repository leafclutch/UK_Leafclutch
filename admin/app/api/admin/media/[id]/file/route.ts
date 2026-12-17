import { NextResponse } from "next/server"

import { readMediaUrl } from "@/lib/api/media"
import { requireSessionUser } from "@/lib/auth/server"

/**
 * Open a media object in a new tab. Private evidence needs a short-lived
 * signed URL, so the browser never receives the storage credential.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireSessionUser()

  const { id } = await params

  try {
    const { url } = await readMediaUrl(id)

    return NextResponse.redirect(url)
  } catch {
    return new NextResponse("That file could not be opened.", { status: 404 })
  }
}
