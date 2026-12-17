import { NextResponse } from "next/server"
import { recordAuthAudit } from "@/lib/auth/audit"
import {
  assuranceStep,
  authError,
  clientIp,
  finaliseSession,
  readJson,
  requireSameOrigin,
  requireSupabase,
  requireThrottle,
} from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"
import { clearFailures, recordFailure } from "@/lib/auth/throttle"

type SignInBody = {
  email?: string
  password?: string
}

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request) ?? requireSupabase()
  if (blocked) return blocked

  const body = await readJson<SignInBody>(request)
  const email = body?.email?.trim().toLowerCase() ?? ""
  const password = body?.password ?? ""

  if (
    !email.includes("@") ||
    email.length > 254 ||
    password.length === 0 ||
    password.length > 1024
  ) {
    return authError(422, "validation_error", "Enter your email address and password.")
  }

  const throttleKey = `sign-in:${email}|${clientIp(request)}`
  const throttled = requireThrottle(throttleKey)
  if (throttled) return throttled

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data.user) {
    recordFailure(throttleKey)
    await recordAuthAudit({ event: "sign_in_failed", email, request })
    return authError(401, "invalid_credentials", "The email or password is incorrect.")
  }

  clearFailures(throttleKey)

  const step = await assuranceStep(supabase)

  if (step === "done") return finaliseSession(supabase)
  if (step === "enrol") return NextResponse.json({ step, email })

  return NextResponse.json({ step })
}
