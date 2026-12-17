# 0002 — A signed stateless admin cookie carrying only `{sub, aal, exp}`

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`AUTH.md`](../auth/AUTH.md), Backend ADR [0009](../../../Backend/docs/adr/0009-bff-cookie-transport.md)

## Context

Every page and action needs two facts cheaply: "is this browser the staff member
who completed `aal2`?" and "what may they do?". The first is known to the BFF; the
second is known only to FastAPI, which is the authority on role.

A cookie that a client can forge could grant access, so the first fact must be
tamper-evident. Putting the role in that cookie would make the BFF an authority
it is not meant to be, and would drift from `public.users.role`.

## Decision

The BFF issues one **HMAC-signed, HttpOnly** cookie — `leafclutch_admin` in
development, `__Host-leafclutch_admin` in production — whose payload is only
`{sub, aal, exp}`. It is signed with `BFF_SESSION_SECRET` (≥ 32 characters),
verified with HMAC-SHA256 and `timingSafeEqual`, and its payload shape is checked
before use (`lib/auth/session-cookie.ts`). Expiry is enforced both in `proxy.ts`
and in `readAdminSession()`, because route handlers bypass the proxy.

The **role and profile always come from `GET /auth/me`** (`lib/auth/server.ts`),
never from the cookie.

## Why

- The edge (proxy) can reject a tampered or expired session without a network
  call, while the role still resolves from the backend.
- A stolen cookie is bounded: it carries no token and no permission, only an
  assertion that the browser signed in at `aal2`, which FastAPI re-checks anyway.

## Consequences

- Stateless: there is no server-side session table to revoke a single cookie.
  Sign-out clears it; expiry and secret rotation end sessions; disabling a user
  is enforced by FastAPI (`revoke_user_sessions`).
- Rotating `BFF_SESSION_SECRET` signs everyone out.
- `aal2` is asserted in three places (proxy, `requireSessionUser()`, and
  `finaliseSession()` reading the backend response) — a deliberate overlap.

## Alternatives considered

- **A server-side session store:** stronger revocation; deferred as future
  hardening (Backend ADR 0009). Not needed at the current single-instance scale.
- **Role in the cookie:** rejected — two sources of truth, and a signed cookie
  would then be an authorisation decision.
- **No cookie, call `/auth/me` on every request:** rejected — an extra round trip
  on every page and no way to gate at the edge.
