# Authentication and session — Leafclutch Admin

End-to-end auth for the Next.js BFF: sign-in, TOTP, session cookie, route
protection, reset, invites and preview. Every step below is traced to the file
that implements it.

---

## 1. Identity model

- **Supabase Auth** is the staff identity provider (password + TOTP).
- **FastAPI** verifies the Supabase JWT on every call and is the authority on
  role (`Admin` / `Editor`) and on the 12-hour idle boundary.
- **The BFF** owns sign-in, TOTP, reset, invites and its own signed cookie. The
  browser never receives a Supabase key, the access token, or the shared
  secret (`lib/auth/env.ts:1-6`).

Three session facts travel differently:

| Fact | Where it lives | Who trusts it |
|------|----------------|---------------|
| Supabase access/refresh token | HttpOnly Supabase cookies (`sb-*`) | BFF only, forwarded as `Authorization: Bearer` |
| "This browser signed in at aal2" | signed `leafclutch_admin` cookie | `proxy.ts`, `readAdminSession()` |
| Role and profile | `GET /auth/me` | every page and action, via `requireSessionUser()` |

A signed cookie can never grant a role: it carries only `{sub, aal, exp}`
(`lib/auth/session-cookie.ts:3-15`).

### 1.1 Data flow

The three session facts flow differently. The diagram is a data-flow diagram: a
rounded node is a process, `[( )]` is a store, a plain box is an entity or
boundary, and each arrow is labelled.

```mermaid
flowchart LR
    B["Staff browser"] -->|"email + password"| SI["POST /api/auth/sign-in"]
    SI -->|"signInWithPassword()"| Sup["Supabase Auth"]
    Sup -->|"access + refresh token"| SI
    SI -->|"Set-Cookie: sb-* HttpOnly"| B
    SI -->|"access token"| Fin["finaliseSession()"]
    Fin -->|"POST /auth/session (Bearer)"| API["FastAPI"]
    API -->|"aal, idle_expires_at, profile"| Fin
    Fin -->|"Set-Cookie: leafclutch_admin signed {sub, aal, exp}"| B
    B -->|"later request"| P["proxy.ts"]
    P -->|"cookie + access token"| R["requireSessionUser()"]
    R -->|"GET /auth/me (Bearer)"| API
    API -->|"role, profile"| R
```

The BFF is the trust boundary: the browser sees only the two HttpOnly cookies,
never the Supabase token and never the role. The Supabase token is held in an
HttpOnly cookie — out of reach of JavaScript, but not in a separate server-side
store (see [ADR 0002](../adr/0002-signed-admin-cookie.md)).

### 1.2 Sign-in sequence

```mermaid
sequenceDiagram
    participant B as Staff browser
    participant BFF as Next.js BFF
    participant S as Supabase Auth
    participant API as FastAPI
    B->>BFF: POST /api/auth/sign-in { email, password }
    BFF->>BFF: sameOrigin(), throttle key sign-in:<email>|<ip>
    BFF->>S: signInWithPassword()
    S-->>BFF: session (aal1) + access token
    alt verified factor exists
        BFF->>S: mfa.challengeAndVerify(code)
        S-->>BFF: session (aal2)
    else first sign-in
        BFF->>S: mfa.enroll(totp)
        S-->>BFF: QR + secret
        BFF->>S: mfa.challengeAndVerify(code)
        S-->>BFF: session (aal2)
    end
    BFF->>API: POST /auth/session (Bearer)
    API-->>BFF: aal2 session, idle_expires_at
    BFF-->>B: Set-Cookie sb-* and signed leafclutch_admin; step: done
```

---

## 2. Cookies

| Cookie | Flags | Lifetime | Purpose |
|--------|-------|----------|---------|
| `leafclutch_admin` (dev) / `__Host-leafclutch_admin` (prod) | HttpOnly, Secure in prod, SameSite=Lax, path `/` | `maxAge` from the backend's `idle_expires_at` | HMAC-signed `{sub, aal, exp}` |
| Supabase `sb-*` | HttpOnly, Secure in prod, SameSite=Lax, path `/` | Supabase-managed | access + refresh token |
| `leafclutch_invite` | HttpOnly, Secure in prod, SameSite=Lax | 15 minutes | one-time invite token, moved off the URL |

Definitions: `lib/auth/session-cookie.ts:95-113`,
`lib/auth/supabase/cookie-options.ts`. Both the proxy and the server client pass
the same Supabase options; omitting them would let auth-js fall back to
JavaScript-readable cookies.

The signing secret is `BFF_SESSION_SECRET`. It must be at least 32 characters;
a present-but-short value throws in every environment, and production throws if
it is missing (`lib/auth/session-cookie.ts:27-43`). Local development falls back
to a fixed dev secret.

The cookie is verified with HMAC-SHA256 and `timingSafeEqual`, and the payload
shape is checked before use (`lib/auth/session-cookie.ts:55-89`). Expiry is
enforced both in the proxy and in `readAdminSession()`, because route handlers
bypass the proxy (`lib/auth/server.ts:32-41`).

---

## 3. Sign-in

Entry point: `app/login/page.tsx` → `features/auth/sign-in-screen.tsx`. The
screen posts to `/api/auth/sign-in` and then follows the `step` it receives.

1. **Credentials** — `POST /api/auth/sign-in`
   (`app/api/auth/sign-in/route.ts`)
   - `sameOrigin()` first; a missing origin is rejected.
   - Supabase must be configured.
   - Throttle key `sign-in:<email>|<ip>`, 5 failures / 15 minutes
     (`lib/auth/throttle.ts`).
   - `supabase.auth.signInWithPassword()`.
   - Failure: record the attempt and audit `sign_in_failed` (email is hashed).
   - Success: clear failures, ask `assuranceStep()`.
2. **Assurance step** — `assuranceStep()` (`lib/auth/route-helpers.ts:75-83`)
   returns:
   - `done` — current level is already `aal2` (for example a verified session);
   - `mfa` — a verified factor exists, so ask for the code;
   - `enrol` — no factor, so first-time TOTP enrolment.
3. **Enrolment** — `POST /api/auth/mfa/enrol`
   (`app/api/auth/mfa/enrol/route.ts`). Removes an abandoned unverified factor,
   calls `mfa.enroll({ factorType: "totp" })`, and returns `{qrCode, secret}`.
   The QR is normalised to a base64 SVG data URL
   (`lib/auth/route-helpers.ts:110-120`).
4. **Verification** — `POST /api/auth/mfa/verify`
   (`app/api/auth/mfa/verify/route.ts`)
   - Throttle key `mfa:<ip>`.
   - Code must be exactly six digits.
   - Uses the verified factor, falling back to the unverified one so first
     enrolment can complete.
   - `mfa.challengeAndVerify()`; a failure records an attempt.
5. **Finalise** — `finaliseSession()` (`lib/auth/route-helpers.ts:126-152`)
   - Takes the Supabase access token.
   - `POST /auth/session` on FastAPI. This is where the backend creates its
     session and idle clock.
   - Rejects the result unless `session.aal === "aal2"`.
   - `setAdminSessionFromResponse()` signs the admin cookie with a `maxAge`
     derived from `idle_expires_at` (`lib/auth/server.ts:43-56`).

After `step: "done"`, the screen calls `router.replace(safeNext(next))` and
`router.refresh()`. `safeNext()` allows only an in-app path and rejects `//`
and backslashes (`lib/auth/safe-next.ts`).

### Why the browser does not call Supabase

There is no browser Supabase client. The sign-in screen posts to BFF route
handlers, which hold the server client. This is what keeps the token out of
JavaScript (`lib/auth/supabase/server.ts:8-11`).

---

## 4. Route protection

Three layers, in order:

1. **`proxy.ts`** — runs on every page except `/api`, static assets and icons
   (`proxy.ts:136-140`).
   - Public paths: `/login`, `/no-access`, `/admin/accept-invite`,
     `/admin/reset-password`, `/auth/confirm`.
   - Refreshes the Supabase session and copies refreshed cookies onto the
     response.
   - Without a Supabase session on a protected path → `/login`.
   - Without a valid, unexpired `aal2` admin cookie → `/login?reason=expired`.
   - A signed-in admin who opens `/login` is sent to `/`.
2. **`requireSessionUser()`** — `lib/auth/server.ts:101-141`
   - Marks the render request-time (`await connection()`).
   - Reads and verifies the signed cookie, including expiry.
   - Preview sessions short-circuit here only when preview is enabled.
   - Requires `aal === "aal2"`.
   - Reads the Supabase access token, then calls `GET /auth/me`.
   - Redirects:
     - no cookie / no token → `/api/auth/session-error?reason=expired`
     - not aal2, or backend `mfa_required` → `?reason=mfa`
     - backend `401 session_idle` → `?reason=idle`
     - backend `403` → `/no-access`
   - Wrapped in React `cache()` so a layout and page share one call.
3. **`requireRole("admin")`** — `lib/auth/server.ts:143-149`. Calls the above,
   then redirects an Editor to `/no-access`.

Route handlers re-check because they bypass the proxy:

- `app/api/admin/media/upload/route.ts` — `sameOrigin()` then
  `requireSessionUser()` before reading the body.
- `app/api/admin/enquiries/export/route.ts` — `requireSessionUser()` and an
  explicit `role === "admin"` check.
- `app/api/admin/media/[id]/file/route.ts` — `requireSessionUser()`.

Server actions re-check too, so a direct call cannot skip the UI:
`lib/actions/content.ts`, `enquiries.ts`, `media.ts`, `users.ts`,
`approvals.ts`, `audit.ts`, `pickers.ts`.

---

## 5. Idle timeout and expiry

- The backend sets `idle_expires_at`; the BFF cookie's `maxAge` mirrors it
  (`lib/auth/server.ts:25-30,43-56`).
- The proxy rejects an expired signed cookie (`proxy.ts:52-53`).
- `requireSessionUser()` maps backend `401 session_idle` to
  `/login?reason=idle`; the login screen shows "You were signed out after 12
  hours of inactivity." (`features/auth/sign-in-screen.tsx:25-31`).
- Any other 401 → `reason=expired`.

---

## 6. Password reset

1. **Request** — `POST /api/auth/reset-password/request`
   (`app/api/auth/reset-password/request/route.ts`)
   - `sameOrigin()`, throttle key `reset:<email>|<ip>`.
   - `resetPasswordForEmail` with `redirectTo = APP_BASE_URL + /admin/reset-password`.
   - Always returns `{ok:true}`, so account existence is not disclosed.
   - Audits `password_reset` (hashed email).
2. **Link** — Supabase redirects to `/admin/reset-password?code=…`. The proxy
   exchanges the code **server-side**, strips the query string, and redirects to
   the clean URL (`proxy.ts:89-106`). On failure it sets `?error=expired`.
   The flow id (`sb_flow_id`) is forwarded when present so the correct PKCE
   verifier is used.
3. **Validate** — `GET /api/auth/recovery/session`
   (`app/api/auth/recovery/session/route.ts`) calls `auth.getUser()` (not
   `getSession()`) and returns the email; a dead recovery session returns 401.
4. **Complete** — `POST /api/auth/reset-password/complete`
   (`app/api/auth/reset-password/complete/route.ts`)
   - Password length 12–128.
   - `supabase.auth.updateUser({ password })`.
   - A missing recovery session → 401 "link expired"; other failures keep the
     form so the user can retry.
   - If the assurance level is `aal2`, it finalises the session; otherwise it
     returns the `mfa`/`enrol` step.

Tokens never appear in the URL fragment or a request body; the code is exchanged
in the proxy.

---

## 7. Invite acceptance

1. The invite link carries `?token=…` on `/admin/accept-invite`. The proxy moves
   it into the HttpOnly `leafclutch_invite` cookie and redirects to the clean
   URL (`proxy.ts:56-65`).
2. `app/admin/accept-invite/page.tsx` reads the cookie and validates the token
   with `GET /auth/invites/{token}`. It renders a notice for missing (no
   cookie), invalid (404), expired (410), already accepted, or unavailable.
3. `POST /api/auth/accept-invite` (`app/api/auth/accept-invite/route.ts`)
   - `sameOrigin()`, token from the cookie, password length 12–128.
   - `POST /auth/invites/accept` on FastAPI.
   - Clears the cookie on 404/410, then calls `signInWithPassword` with the
     invited email.
   - Returns the same `step` (`done` / `mfa` / `enrol`) as sign-in.

The BFF clears the cookie after the accept call; the page also refuses an
invite whose `accepted_at` is set.

---

## 8. Email confirmation and sign-out

- **`GET /auth/confirm`** (`app/auth/confirm/route.ts`) exchanges a Supabase
  `code` server-side and redirects to `/login`, or to `/login?reason=confirm` on
  failure. Responses are `no-store` with `Referrer-Policy: no-referrer`.
- **`POST /api/auth/sign-out`** (`app/api/auth/sign-out/route.ts`) requires
  same-origin, audits `sign_out`, calls `supabase.auth.signOut()`, then clears
  the admin cookie.
- **Client caches on sign-out:** `components/layout/user-menu.tsx` clears the
  TanStack Query cache (`queryClient.clear()`) and hard-navigates to `/login`
  (`lib/navigate.ts`), so the Next client router cache is dropped and the next
  user on the same tab cannot see the previous session's screens. A failed
  sign-out does not clear or navigate.
- **`GET /api/auth/session-error`** (`app/api/auth/session-error/route.ts`)
  - Accepts only same-origin navigation (`Sec-Fetch-Site` same-origin/none, with
    an Origin/Referer fallback).
  - Allow-lists the reason: `expired`, `idle`, `mfa`, `forbidden`, `confirm`.
  - Signs out of Supabase when configured, clears the admin cookie, redirects to
    `/login?reason=…`, and sets `Cache-Control: no-store`.

---

## 9. Preview mode

`previewEnabled()` is true only when **all** of these hold
(`lib/auth/env.ts:29-35`):

- `NODE_ENV !== "production"`,
- `AUTH_PREVIEW=1`,
- Supabase is not configured.

`POST /api/auth/preview` (same-origin) writes an unsigned fixture session for
the fixed preview user and `requireSessionUser()` returns that user without
calling the backend. It is a development shortcut, not a staff account; the
file records it as a `shortcut:` to remove once development credentials exist.

---

## 10. Environment

| Variable | Required | Effect when missing |
|----------|----------|---------------------|
| `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` | for real auth | auth routes return 503; preview may be used locally |
| `BFF_SESSION_SECRET` | production | throws; dev uses a fixed fallback; short values always throw |
| `API_ORIGIN` | yes | `authedRequest` throws `configuration_error` |
| `APP_BASE_URL` | yes | `sameOrigin()` fails closed, so every form post is 403 |
| `TRUSTED_IP_HEADER` | optional | falls back to right-most `X-Forwarded-For` |
| `BFF_SHARED_SECRET` | optional | auth audit is skipped if unset |
| `AUTH_PREVIEW` | optional | preview off |

`.env.example` lists these; `.env.local` is gitignored
(`admin/.gitignore:38`).

---

## 11. Security invariants

- No `NEXT_PUBLIC_` secret anywhere; the browser has no Supabase or shared key.
- The signed cookie carries no token and no role.
- `aal2` is required at the proxy, in `requireSessionUser()`, and again when
  `finaliseSession()` reads the backend response.
- CSRF: SameSite=Lax plus a **fail-closed** `sameOrigin()` on every
  state-changing form post.
- The login throttle and audit are Best-effort and per instance; audit failures
  never block auth (`lib/auth/audit.ts:50-52`).
- The reset flow exchanges the recovery code on the server and never reads a URL
  fragment.

Known open items are tracked in [`SECURITY_REVIEW.MD`](../reviews/SECURITY_REVIEW.MD).

---

## 12. File map

| Concern | File |
|---------|------|
| Public/protected routing, Supabase refresh, code exchange, invite cookie | `proxy.ts` |
| Signed cookie sign/verify, options, expiry | `lib/auth/session-cookie.ts` |
| Session read, `/auth/me`, `requireSessionUser`, `requireRole` | `lib/auth/server.ts` |
| Supabase server client and cookie flags | `lib/auth/supabase/server.ts`, `lib/auth/supabase/cookie-options.ts` |
| same-origin, IP, assurance, TOTP, finalise | `lib/auth/route-helpers.ts` |
| Failed-attempt throttle | `lib/auth/throttle.ts` |
| Auth audit (hashed email) | `lib/auth/audit.ts` |
| Config and preview gate | `lib/auth/env.ts` |
| Post-login redirect allow-list | `lib/auth/safe-next.ts` |
| Sign-in, MFA, sign-out, reset, invite, confirmation | `app/api/auth/*`, `app/auth/confirm/route.ts` |
| Screens | `features/auth/*`, `app/login`, `app/admin/*-password`, `app/admin/accept-invite` |
| Tests | `tests/security/*`, `lib/auth/*.test.ts` |
