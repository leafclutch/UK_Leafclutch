import { NextResponse } from "next/server"
import { isAuthSessionMissingError } from "@supabase/supabase-js"
import {
  assuranceStep,
  authError,
  finaliseSession,
  readJson,
  requireSameOrigin,
  requireSupabase,
} from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

type CompleteBody = {
  password?: string
}

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request) ?? requireSupabase()
  if (blocked) return blocked

  const body = await readJson<CompleteBody>(request)
  const password = body?.password ?? ""

  if (password.length < 12 || password.length > 128) {
    return authError(422, "validation_error", "Use a password of at least 12 characters.")
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    // Only a missing recovery session means the link is spent; any other failure
    // (weak password, rate limit) keeps the form so the user can retry.
    if (isAuthSessionMissingError(error)) {
      return authError(401, "invalid_token", "This reset link has expired. Request a new one.")
    }

    return authError(
      error.status ?? 400,
      error.code ?? "invalid_password",
      "The password could not be changed. Try again.",
    )
  }

  const step = await assuranceStep(supabase)

  if (step === "done") return finaliseSession(supabase)

  return NextResponse.json({ step })
}
