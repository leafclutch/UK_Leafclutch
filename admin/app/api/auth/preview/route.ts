import { NextResponse } from "next/server"
import { previewEnabled } from "@/lib/auth/env"
import { authError, requireSameOrigin } from "@/lib/auth/route-helpers"
import { setPreviewSession } from "@/lib/auth/server"

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request)
  if (blocked) return blocked

  if (!previewEnabled()) {
    return authError(404, "not_found", "Preview sign-in is not available.")
  }

  await setPreviewSession()

  return NextResponse.json({ step: "done" })
}
