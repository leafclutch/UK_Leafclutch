# 0010 — Instant navigation: 5-minute private caches, cached session, and Phase 2 client data cache

- **Status:** Accepted — Phase 1 implemented; Phase 2 planned
- **Date:** 2026-12-20
- **Deciders:** Admin maintainers
- **Related:** [`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md) §5, [`AUTH.md`](../auth/AUTH.md) §8, ADR [0006](0006-server-components-private-cache.md)

## Context

Client-side navigation between screens showed a full-page skeleton on every
click, and revisiting a screen re-read it from the server. The screens are
Server Components that read the session and data on each render, and every
`"use cache: private"` loader used `cacheLife({ stale: 60 })`.

The Next.js 16 Cache Components docs (`node_modules/next/dist/docs`) explain
why:

- A `stale` of **30 s to under 5 minutes** is included in prerenders but
  **excluded from the route's App Shell** (`cacheLife.md`, "Prerendering
  behavior"). Per-link prefetching needs ≥ 30 s; **App Shell inclusion needs
  ≥ 5 minutes**. At 60 s the prefetched shell carried a fallback for every
  loader, so each navigation streamed the content behind the skeleton.
- An uncached session read (`cookies()` + `GET /auth/me`) at the top of the
  layout is a dynamic hole. Under Cache Components the current-user read must
  be a `"use cache: private"` scope so it can be prefetched and cached per
  session (`authentication-with-cache-components.md`, Step 1).
- **Automatic prefetching runs only in production** (`prefetching.md`).
  `next dev` never prefetches, so local testing always shows the skeleton.
- `staleTimes.dynamic` defaults to `0`, so dynamic pages are not client-cached
  unless `cacheLife`'s `stale` sets the route's window.

Most polished admin/dashboard apps (Linear, Notion, Stripe, Vercel, Shopify
admin) avoid skeletons by keeping a **client-side data cache** and prefetching
on intent, so navigation needs no server round trip. The admin already uses
TanStack Query for media/enquiries and the cross-screen picker records.

## Decision

### Phase 1 — implemented, server-first (stays in `admin/`)

- **5-minute stale window** on the page-facing `"use cache: private"` loaders
  in `lib/api/*` (`cacheLife({ stale: 300 })`), so they are eligible for the
  per-route App Shell and revisits render from the client cache.
  `loadPickerRecords` uses `cacheLife({ stale: Infinity })` (dedup only;
  refreshed by its content/media tags) so it cannot lower a route's window.
- **The session is a private cache.** `requireSessionUser` is
  `"use cache: private"` with a 5-minute window; a redirect on a cache miss
  throws and is not cached. Route handlers keep the uncached
  `requireApiSessionUser`.
- **Picker records load client-side.** The dashboard layout no longer awaits
  `loadPickerRecords()`; `PickerRecordsProvider` fetches them through
  `loadPickerRecordsAction` with Query (`initialData` optional, `staleTime`
  5 minutes), so the layout no longer blocks on an N+1 read.
- **Logout clears client caches.** `UserMenu` clears the TanStack Query cache
  (`queryClient.clear()`) and hard-navigates (`window.location.assign`,
  `lib/navigate.ts`) so the Next client router cache is discarded and the next
  user on the tab cannot see this session's screens. A failed sign-out does
  not clear or navigate.
- **Writes stay server-authoritative.** Every server action still calls
  `requireSessionUser()`/`requireRole()` and every route handler
  `requireApiSessionUser()`/role checks; the backend is the authority. Writes
  invalidate with `revalidatePath`/`updateTag` (and the Query cache via the
  existing invalidation helpers).

### Phase 2 — planned (TanStack Query for the list/edit screens)

The chosen behaviour: **instant revisits; a skeleton on the first open of a
screen is acceptable**, with a 5-minute window for list/edit screens.

- Move the heavy list/edit screens — services, projects, FAQs, proof, media,
  enquiries, approvals, audit — to **TanStack Query**, using the existing
  server actions (`loadMediaPage`, `loadEnquiryPage`, `loadPickerRecordsAction`
  and a `loadCollection`-style action). The server page still verifies
  session/role and passes `initialData`; the client renders from the Query
  cache on revisits and refreshes in the background.
- Per screen: `staleTime` about 5 minutes, `placeholderData: keepPreviousData`
  (keep the previous list while a filter or route change loads), **prefetch on
  intent** (hover/focus), and invalidate on mutation through the existing query
  keys.
- Replace full-page `loading.tsx` flashes with small `<Suspense>` regions and
  a `useLinkStatus` top progress bar so the chrome and header stay; skeletons
  remain for a cold first load only.
- Keep the dashboard, permissions and all writes server-authoritative.

## Why

- Phase 1 is the smallest change that makes revisits instant while keeping the
  server-first architecture and the existing security model. Five minutes is
  the framework's App Shell threshold, and the session read follows the
  framework's own auth-with-Cache-Components pattern.
- Phase 2 follows how the apps staff are used to work: a client data cache
  with prefetch-on-intent, keep-previous and optimistic writes, not a server
  round trip per navigation.

## Consequences

- Another staff member's edit can be up to 5 minutes stale in the UI; the
  member's own writes appear immediately because revalidation clears the client
  cache. The backend still enforces every write.
- `"use cache: private"` is browser-only in production; it does not cache on
  the server across requests.
- The 12-hour idle boundary and the `/auth/me` `last_seen_at` refresh are
  checked on a cache miss, so they can lag by up to the cache window.
- Client caches must be cleared at the session boundary (done on sign-out; the
  session-error route hard-redirects). Do not raise `gcTime` for the media
  Query, and keep filter/cursor values in query keys.
- `next dev` never prefetches; verify navigation behaviour in a production
  build (`npm run build && npm start`).
- `const instant = false` remains on the pages until Phase 2 restructures them;
  it only opts out of instant-navigation validation and does not by itself make
  a route block.

## Alternatives considered

- **Only tune `stale`.** Below 5 minutes the content is excluded from the App
  Shell, so the shell still carries a fallback — insufficient.
- **Cache the session in the admin cookie / skip `/auth/me`.** Rejected — the
  role must come from `/auth/me` (ADR 0002; the cookie carries only
  `{sub, aal, exp}`).
- **Shared (non-private) cache for the list reads.** Rejected — user-specific
  data would leak across sessions; reference-only data could be shared later
  if proven safe.
- **Move everything to the client (SPA).** Rejected — the token stays
  server-side (ADR 0001); Phase 2 keeps server-rendered shells and
  server-authoritative writes.
- **Show no loading state.** Rejected — a cold first load needs one; skeletons
  stay for cold loads only.

## References

- `node_modules/next/dist/docs/01-app/02-guides/instant-navigation.md`
- `.../optimizing-the-static-shell.md`, `.../optimizing-prefetching.md`,
  `.../authentication-with-cache-components.md`
- `.../03-api-reference/01-directives/use-cache-private.md`,
  `.../04-functions/cacheLife.md`
