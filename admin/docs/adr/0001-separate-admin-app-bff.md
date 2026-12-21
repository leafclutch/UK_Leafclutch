# 0001 — A separate admin app behind a server-side BFF

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** Backend ADR [0006](../../../Backend/docs/adr/0006-self-hosted-fastapi.md), [0007](../../../Backend/docs/adr/0007-supabase-auth.md), [0009](../../../Backend/docs/adr/0009-bff-cookie-transport.md)

## Context

Leafclutch UK has three deliverables in one repository: `Frontend/` (the public
site, still a placeholder), `Backend/` (FastAPI) and `admin/` (this app). The
original backend design assumed one Next.js app serving both the public site and
`/admin` (`Backend/docs/design.md`). In practice the two have opposite needs:

- the public site is server-rendered for SEO, animation-heavy and read-mostly;
- the admin is a form-first, staff-only tool with a large authenticated surface,
  its own auth flows and no public exposure.

Mixing them means one bundle, one deploy and one set of auth assumptions for two
very different things. The admin must also never hold a Supabase key or an API
token in the browser.

## Decision

`admin/` is a standalone Next.js application. It reaches Supabase Auth and
FastAPI **only from the server**, through route handlers, server actions and
`lib/api/http.ts`. The browser receives HTML/RSC and posts same-origin forms; it
never talks to FastAPI or Supabase directly, and no secret is prefixed
`NEXT_PUBLIC_`.

## Why

- The admin's trust model (signed cookie, `aal2`, no browser key) is easier to
  reason about when it owns the whole surface.
- The public site's SEO and animation concerns never constrain the admin, and
  vice versa.
- Shared design tokens and a few base components are reused by duplication; the
  cost is small compared with coupling two apps' release cadence.

## Consequences

- Two applications to build, test and deploy; some design tokens are shared by
  copy rather than by a package.
- Every authenticated byte is an extra server hop, but the BFF is also where
  caching, guard re-checks and token safety live.
- The Node server is a runtime dependency; there is no static export.

## Alternatives considered

- **One Next.js app with `/admin`** (`Backend/docs/design.md`): rejected — it
  couples the public site's rendering and deploy to the admin's auth and surface.
- **A browser-side Supabase client and direct API calls:** rejected — it would
  expose the token to JavaScript and contradict the stated security model.
