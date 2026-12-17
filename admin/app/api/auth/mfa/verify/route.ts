import { NextResponse } from "next/server"
import {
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

type VerifyBody = {
  code?: string
}

export async function POST(request: Request) {
  const originBlocked = requireSameOrigin(request)
  if (originBlocked) return originBlocked

  const throttleKey = `mfa:${clientIp(request)}`
  const throttled = requireThrottle(throttleKey)
  if (throttled) return throttled

  const notConfigured = requireSupabase()
  if (notConfigured) return notConfigured

  const body = await readJson<VerifyBody>(request)
  const code = body?.code?.trim() ?? ""

  if (!/^\d{6}$/.test(code)) {
    return authError(422, "validation_error", "Enter all six digits from your authenticator app.")
  }

  const supabase = await createSupabaseServerClient()
  const { data: factors } = await supabase.auth.mfa.listFactors()
  // First enrolment verifies the unverified factor; later sign-ins use the
  // verified one. Without the fallback a new authenticator can never be saved.
  const factor =
    factors?.all.find(
      (candidate) => candidate.factor_type === "totp" && candidate.status === "verified",
    ) ??
    factors?.all.find(
      (candidate) => candidate.factor_type === "totp" && candidate.status === "unverified",
    )

  if (!factor) return NextResponse.json({ step: "enrol" })

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code,
  })

  if (error) {
    recordFailure(throttleKey)
    return authError(401, "invalid_code", "That code was not accepted. Try the next one.")
  }

  clearFailures(throttleKey)

  return finaliseSession(supabase)
}
