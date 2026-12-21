import { NextResponse } from "next/server"
import { getSupabaseConfig } from "@/lib/auth/env"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

function redirect(url: URL): NextResponse {
  const response = NextResponse.redirect(url)
  response.headers.set("Cache-Control", "no-store")
  response.headers.set("Referrer-Policy", "no-referrer")
  return response
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get("code")

  if (!code || !getSupabaseConfig()) {
    return redirect(new URL("/login?reason=confirm", url.origin))
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) return redirect(new URL("/login?reason=confirm", url.origin))

  return redirect(new URL("/login", url.origin))
}
