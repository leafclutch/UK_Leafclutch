import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseConfig, previewEnabled } from "@/lib/auth/env"
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/auth/supabase/cookie-options"
import {
  INVITE_TOKEN_COOKIE,
  adminCookieName,
  inviteCookieOptions,
  isExpired,
  sessionCookieOptions,
  verifySession,
} from "@/lib/auth/session-cookie"

const PUBLIC_PATHS = new Set([
  "/login",
  "/no-access",
  "/admin/accept-invite",
  "/admin/reset-password",
  "/auth/confirm",
])

const TOKEN_PATHS = new Set(["/admin/accept-invite", "/admin/reset-password", "/auth/confirm"])

function withTokenHeaders(response: NextResponse, pathname: string): NextResponse {
  if (TOKEN_PATHS.has(pathname)) {
    response.headers.set("Cache-Control", "no-store")
    response.headers.set("Referrer-Policy", "no-referrer")
  }

  return response
}

function copyCookies(from: NextResponse, to: NextResponse): void {
  for (const { name, value, ...options } of from.cookies.getAll()) {
    to.cookies.set(name, value, options)
  }
}

function loginRedirect(request: NextRequest, reason?: string): NextResponse {
  const url = new URL("/login", request.url)
  if (reason) url.searchParams.set("reason", reason)
  if (request.nextUrl.pathname !== "/") url.searchParams.set("next", request.nextUrl.pathname)

  const response = NextResponse.redirect(url)
  response.cookies.set(adminCookieName(), "", sessionCookieOptions(0))
  return response
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPublic = PUBLIC_PATHS.has(pathname)
  const admin = verifySession(request.cookies.get(adminCookieName())?.value)
  const activeAdmin = admin && !isExpired(admin) && admin.aal === "aal2" ? admin : null
  const config = getSupabaseConfig()

  // Invite links carry the raw token once. Move it into an HttpOnly cookie and
  // redirect to a clean URL before the page or any client script sees it.
  const inviteToken = request.nextUrl.searchParams.get("token")
  if (pathname === "/admin/accept-invite" && inviteToken) {
    const clean = new URL(request.url)
    clean.search = ""
    const response = NextResponse.redirect(clean)
    response.cookies.set(INVITE_TOKEN_COOKIE, inviteToken, inviteCookieOptions())
    return withTokenHeaders(response, pathname)
  }

  let response = NextResponse.next({ request })
  let cookieCarrier: NextResponse | null = null

  if (config) {
    const supabase = createServerClient(config.url, config.publishableKey, {
      cookieOptions: SUPABASE_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          cookieCarrier = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            cookieCarrier.cookies.set(name, value, options)
          }
        },
      },
    })

    // Exchange a recovery code server-side so the browser never keeps it.
    if (pathname === "/admin/reset-password" && request.nextUrl.searchParams.has("code")) {
      const code = request.nextUrl.searchParams.get("code") ?? ""
      // auth-js 2.120 keys PKCE verifiers per flow; pass the flow id when the
      // redirect carries one so the right verifier is used.
      const flowId = request.nextUrl.searchParams.get("sb_flow_id") ?? undefined
      const { error } = await supabase.auth.exchangeCodeForSession(
        code,
        flowId ? { flowId } : undefined,
      )
      const clean = new URL(request.url)
      clean.search = ""
      if (error) clean.searchParams.set("error", "expired")

      const redirect = NextResponse.redirect(clean)
      if (cookieCarrier) copyCookies(cookieCarrier, redirect)
      return withTokenHeaders(redirect, pathname)
    }

    const { data } = await supabase.auth.getSession().catch(() => ({
      data: { session: null },
    }))

    if (!isPublic && !data.session) {
      return withTokenHeaders(loginRedirect(request), pathname)
    }

    if (pathname === "/login" && data.session && activeAdmin) {
      return NextResponse.redirect(new URL("/", request.url))
    }
  } else if (!isPublic && !previewEnabled()) {
    return withTokenHeaders(loginRedirect(request), pathname)
  }

  if (pathname === "/login" && activeAdmin && !config && previewEnabled()) {
    return NextResponse.redirect(new URL("/", request.url))
  }

  if (!isPublic && !activeAdmin) {
    return withTokenHeaders(loginRedirect(request, "expired"), pathname)
  }

  if (cookieCarrier) response = cookieCarrier

  return withTokenHeaders(response, pathname)
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.json|brand).*)",
  ],
}
