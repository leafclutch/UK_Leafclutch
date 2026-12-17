/**
 * A full-page navigation.
 *
 * Unlike `router.push`, this drops the client router cache and all in-memory
 * state, so the next session on this tab cannot see the previous one's rendered
 * screens. Use it at a session boundary (sign-out).
 */
export function hardNavigate(path: string): void {
  window.location.assign(path)
}
