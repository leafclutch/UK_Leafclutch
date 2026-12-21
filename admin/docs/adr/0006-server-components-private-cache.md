# 0006 — Server Components by default with a private per-session read cache

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md) §5
- **Amended by:** [0010](0010-instant-navigation-caching.md) — the stale window is now 5 minutes (300 s), the session is a private cache, picker records load client-side, and sign-out clears the client caches.

## Context

The admin reads FastAPI on almost every screen, and the data is per-staff: it
must never be cached across sessions. Next.js 16's App Router with
`cacheComponents` offers both Server Components and caching primitives
(`"use cache"`, `cacheLife`, `cacheTag`, `updateTag`). Getting this wrong either
leaks one user's data into another's cache or forces a fresh server round trip on
every navigation.

## Decision

- **Server Components are the default.** `"use client"` is added only at the
  interaction boundary (hooks, browser APIs, event handlers).
- Page-facing read loaders in `lib/api/*` are **`"use cache: private"`** with
  `cacheLife({ stale: 60 })`, so a revisited screen renders from the per-session
  client cache.
- Pages that read the session or the network export `const instant = false`.
- A write revalidates its reads with `revalidateContent()` →
  `revalidatePath(path)` **and** `updateTag(tag)` for read-your-writes.

## Why

- `"use cache: private"` is scoped to the session, so caching never crosses
  staff members — the safety property the admin needs.
- Revisits become instant without a fresh FastAPI call, and writes still show
  correctly because they invalidate by path and tag.

## Consequences

- `"use cache: private"` forbids `connection()`; the cookie read behind the token
  is the dynamic marker instead.
- The private cache must not be used for genuinely shared data where it would
  waste memory; and shared caching must not be used for session data.
- Writers must remember `updateTag` for the collection they changed, or a revisit
  shows stale data.

## Alternatives considered

- **Client-side fetching everywhere:** rejected — exposes the token to the
  browser path and slows the first render.
- **`force-dynamic` reads:** rejected — no caching benefit and a round trip per
  navigation.
- **Shared (non-private) caching:** rejected — it would leak one session's data
  into another's.
