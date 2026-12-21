/**
 * Only allow a post-login redirect to an in-app path.
 *
 * Backslashes are rejected as well as protocol-relative URLs: browsers
 * normalise `\` to `/`, so `/\evil.com` would otherwise leave the site.
 */
export function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/"
  }

  return value
}
