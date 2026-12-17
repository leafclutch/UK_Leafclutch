/**
 * Shared Supabase auth cookie flags. Both the proxy and the server client must
 * use these so the access and refresh tokens stay out of JavaScript's reach
 * (HttpOnly) and off cleartext transport (Secure in production).
 */
export const SUPABASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const
