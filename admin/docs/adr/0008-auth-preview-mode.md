# 0008 — `AUTH_PREVIEW=1` as a local-only fixture path

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`AUTH.md`](../auth/AUTH.md) §9, [`TEST_PLAN.md`](../reviews/TEST_PLAN.md) §Tier 4

## Context

Sign-in runs through Supabase Auth, and a local checkout often has no Supabase
project configured. Without a way in, the panel cannot be browsed, and the
end-to-end run would need a live identity provider just to render a page.

## Decision

When **all** of these hold — `NODE_ENV !== "production"`, `AUTH_PREVIEW=1`, and
Supabase is not configured — `previewEnabled()` is true. `POST /api/auth/preview`
(same-origin) writes an unsigned fixture session for the fixed preview user, and
`requireSessionUser()` returns that user without calling the backend.

It is ignored in production and whenever Supabase is configured. Preview has no
Supabase session, so it reaches the API only when `AUTH_PREVIEW_API_TOKEN` is
set; the end-to-end run supplies one and starts the stub API in `e2e/`.

## Why

- Local UI work and the Playwright journeys stay possible without credentials.
- The gate is fail-closed: production and any configured-Supabase environment can
  never enable it.

## Consequences

- An **unsigned** fixture path exists in the codebase. It must stay strictly
  gated and is never evidence that real authentication works.
- The file records it as a `shortcut:` to remove once development credentials
  exist.
- The fixture user is fixed and the token is a stub; preview proves routing,
  guards, layout and empty states, not real auth or CRUD.

## Alternatives considered

- **Mock data only, no session:** rejected — could not exercise the guard, the
  proxy or the authenticated shell.
- **Always require Supabase, even locally:** rejected — it blocks local UI work
  and the e2e suite.
