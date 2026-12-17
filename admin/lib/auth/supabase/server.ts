import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { getSupabaseConfig } from "@/lib/auth/env"
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/auth/supabase/cookie-options"

/**
 * Server-only Supabase Auth client. The resulting tokens stay in HttpOnly
 * cookies managed by `@supabase/ssr`; no browser client is ever created.
 */
export async function createSupabaseServerClient() {
  const config = getSupabaseConfig()

  if (!config) throw new Error("Supabase Auth is not configured.")

  const cookieStore = await cookies()

  return createServerClient(config.url, config.publishableKey, {
    cookieOptions: SUPABASE_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Server Components cannot write cookies; the proxy refreshes them.
        }
      },
    },
  })
}
