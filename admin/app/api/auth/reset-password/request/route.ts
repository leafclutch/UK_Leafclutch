import { NextResponse } from "next/server"
import { recordAuthAudit } from "@/lib/auth/audit"
import {
  authError,
  clientIp,
  readJson,
  requireSameOrigin,
  requireSupabase,
  requireThrottle,
} from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"
import { recordFailure } from "@/lib/auth/throttle"

type ResetBody = {
  email?: string
}

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request) ?? requireSupabase()
  if (blocked) return blocked

  const body = await readJson<ResetBody>(request)
  const email = body?.email?.trim().toLowerCase() ?? ""

  if (!email.includes("@")) {
    return authError(422, "validation_error", "Enter a valid email address.")
  }

  const throttleKey = `reset:${email}|${clientIp(request)}`
  const throttled = requireThrottle(
    throttleKey,
    "Too many requests. Wait a few minutes and try again.",
  )
  if (throttled) return throttled
  recordFailure(throttleKey)

  const origin = process.env.APP_BASE_URL ?? new URL(request.url).origin
  const supabase = await createSupabaseServerClient()

  const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin.replace(/\/+$/, "")}/admin/reset-password`,
  })

  // Only audit a reset that was actually sent; the answer stays the same either way.
  if (!resetError) {
    await recordAuthAudit({ event: "password_reset", email, request })
  }

  // Always the same answer: whether the address exists is not disclosed.
  return NextResponse.json({ ok: true })
}
