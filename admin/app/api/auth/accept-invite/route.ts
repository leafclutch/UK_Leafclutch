import { NextResponse } from "next/server"
import { isApiError } from "@/lib/api/errors"
import { apiRequest } from "@/lib/api/http"
import type { ApiSchemas } from "@/lib/api/types"
import {
  assuranceStep,
  authError,
  finaliseSession,
  readJson,
  requireSameOrigin,
  requireSupabase,
} from "@/lib/auth/route-helpers"
import { clearInviteToken, readInviteToken } from "@/lib/auth/server"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

type AcceptBody = {
  password?: string
}

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request) ?? requireSupabase()
  if (blocked) return blocked

  const token = await readInviteToken()

  if (!token) {
    return authError(410, "invite_expired", "This invitation is no longer available.")
  }

  const body = await readJson<AcceptBody>(request)
  const password = body?.password ?? ""

  if (password.length < 12 || password.length > 128) {
    return authError(422, "validation_error", "Use a password of at least 12 characters.")
  }

  let email: string

  try {
    const accepted = await apiRequest<ApiSchemas["InviteAcceptResponse"]>("/auth/invites/accept", {
      method: "POST",
      body: { token, password },
    })
    email = accepted.user.email
  } catch (error) {
    if (isApiError(error)) {
      if (error.status === 404) {
        await clearInviteToken()
        return authError(404, "invite_invalid", "This invitation is not valid.")
      }
      if (error.status === 410) {
        await clearInviteToken()
        return authError(410, "invite_expired", "This invitation has expired.")
      }
      return authError(error.status || 503, error.code, error.message)
    }

    throw error
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    await clearInviteToken()
    return authError(503, "dependency_unavailable", "Your account is ready. Sign in to continue.")
  }

  await clearInviteToken()

  const step = await assuranceStep(supabase)

  if (step === "done") return finaliseSession(supabase)

  return NextResponse.json({ step, email })
}
