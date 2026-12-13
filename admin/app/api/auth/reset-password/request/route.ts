import { NextResponse } from "next/server"
import { recordAuthAudit } from "@/lib/auth/audit"
import { getSupabaseConfig } from "@/lib/auth/env"
import { authError, clientIp, readJson, sameOrigin } from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"
import { isThrottled, recordFailure, retryAfterSeconds } from "@/lib/auth/throttle"

type ResetBody = {
  email?: string
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return authError(403, "forbidden", "This request came from another site.")
  }

  if (!getSupabaseConfig()) {
    return authError(503, "auth_unconfigured", "Authentication is not configured.")
  }

  const body = await readJson<ResetBody>(request)
  const email = body?.email?.trim().toLowerCase() ?? ""

  if (!email.includes("@")) {
    return authError(422, "validation_error", "Enter a valid email address.")
  }

  const throttleKey = `reset:${email}|${clientIp(request)}`
  if (isThrottled(throttleKey)) {
    const response = authError(
      429,
      "rate_limited",
      "Too many requests. Wait a few minutes and try again.",
    )
    response.headers.set("Retry-After", String(retryAfterSeconds(throttleKey)))
    return response
  }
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
