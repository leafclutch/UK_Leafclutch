import { NextResponse } from "next/server"
import {
  assuranceStep,
  authError,
  enrolTotp,
  requireSameOrigin,
  requireSupabase,
} from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request) ?? requireSupabase()
  if (blocked) return blocked

  const supabase = await createSupabaseServerClient()
  const step = await assuranceStep(supabase)

  if (step === "mfa") return NextResponse.json({ step: "mfa" })
  if (step === "done") return NextResponse.json({ step: "done" })

  const enrolment = await enrolTotp(supabase)

  if (!enrolment) {
    return authError(503, "dependency_unavailable", "Two-step verification could not be set up.")
  }

  return NextResponse.json({ step: "enrol", ...enrolment })
}
