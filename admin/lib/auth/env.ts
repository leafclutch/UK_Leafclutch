/**
 * Auth configuration for the Next.js BFF.
 *
 * Every value here is server-only. None may be prefixed `NEXT_PUBLIC_`, because
 * the browser must never receive a Supabase key or the shared secret.
 */

type SupabaseConfig = {
  url: string
  publishableKey: string
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY

  if (!url || !publishableKey) return null

  return { url: url.replace(/\/+$/, ""), publishableKey }
}

/**
 * Local preview is only for a checkout without Supabase credentials. It is
 * never available in production and never when Supabase is configured.
 *
 * shortcut: preview sessions are unsigned fixtures, not real staff accounts;
 * remove this path once the development Supabase project is wired.
 */
export function previewEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.AUTH_PREVIEW === "1" &&
    getSupabaseConfig() === null
  )
}

export function requireApiOrigin(): string {
  const origin = process.env.API_ORIGIN
  if (!origin) throw new Error("API_ORIGIN is not set for the admin BFF.")
  return origin.replace(/\/+$/, "")
}
