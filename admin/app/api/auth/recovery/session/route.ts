import { NextResponse } from "next/server"
import { authError, requireSupabase } from "@/lib/auth/route-helpers"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

export async function GET() {
  const notConfigured = requireSupabase()
  if (notConfigured) return notConfigured

  const supabase = await createSupabaseServerClient()
  // getUser validates the token with Supabase; getSession would report a dead
  // recovery session and show the form only for updateUser to reject it.
  const { data } = await supabase.auth.getUser()
  const email = data.user?.email

  if (!email) return authError(401, "invalid_token", "This reset link has expired.")

  const response = NextResponse.json({ email })
  response.headers.set("Cache-Control", "no-store")
  return response
}
