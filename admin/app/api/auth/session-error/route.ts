import { NextResponse } from "next/server"
import { getSupabaseConfig } from "@/lib/auth/env"
import { adminCookieName, sessionCookieOptions } from "@/lib/auth/session-cookie"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

const REASONS = new Set(["expired", "idle", "mfa", "forbidden", "confirm"])

/**
 * The clear is a state change, so only start it from this origin. Modern
 * browsers send `Sec-Fetch-Site` on the navigation a server redirect or an
 * in-app link triggers; a third-party `<img>` sends `cross-site`.
 */
function sameOriginNavigation(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site")
  if (site) return site === "same-origin" || site === "none"

  // Older clients omit the header; fall back to the browser's own origin.
  const configured = process.env.APP_BASE_URL
  if (!configured) return false

  try {
    const expected = new URL(configured).origin
    const origin = request.headers.get("origin")
    if (origin) return origin === expected

    const referer = request.headers.get("referer")
    return referer ? new URL(referer).origin === expected : false
  } catch {
    return false
  }
}

export async function GET(request: Request) {
  if (!sameOriginNavigation(request)) {
    return new NextResponse("This request came from another site.", { status: 403 })
  }

  const url = new URL(request.url)
  const requested = url.searchParams.get("reason") ?? "expired"
  const reason = REASONS.has(requested) ? requested : "expired"

  if (getSupabaseConfig()) {
    try {
      const supabase = await createSupabaseServerClient()
      await supabase.auth.signOut()
    } catch {
      // Clearing the BFF cookie below is enough to stop the session.
    }
  }

  const redirectUrl = new URL("/login", url.origin)
  redirectUrl.searchParams.set("reason", reason)

  const response = NextResponse.redirect(redirectUrl)
  response.cookies.set(adminCookieName(), "", sessionCookieOptions(0))
  response.headers.set("Cache-Control", "no-store")

  return response
}
