# Security Review — Leafclutch Admin (`admin/`)

Status: read-only review of the Next.js 16 admin panel and its BFF, plus a
correctness/robustness pass. Scope is `admin/` only — the FastAPI backend
(`Backend/`) was deliberately excluded so this report stands alone. Reviewed
against the working tree at commit `23a6051` (plus uncommitted changes).

Method: line-by-line reading of the auth/BFF, API transport, server actions,
route handlers, middleware/proxy, config, providers, features and UI
components; verification of third-party defaults against the installed
`node_modules` (`@supabase/ssr@0.12.7`); `tsc --noEmit` (clean) and
`npm audit`. This is a code review, not a penetration test. No staging or
production environment was exercised.

Remediation (2026-12-08): **A-1 … A-13 are fixed** in the working tree and
covered by `tests/security/` (86 cases). A-15 is fixed (CI added 2026-12-11).
Re-verified against the working tree on 2026-12-11: §4's **B-4 and B-12 are
also fixed**; A-14, A-16, the remaining §4 defects (B-1, B-2, B-3, B-5 … B-11,
B-13) and §5 remain open. Each fixed finding keeps its original evidence, with
a `Status` note recording what changed.

---

## 1. Executive summary

The admin app is unusually disciplined for its size: the signed BFF cookie is
implemented correctly, the browser never receives a Supabase key or the API
token, all server state flows through a `server-only` transport, the role is
read from the backend only, and there is not a single `dangerouslySetInnerHTML`
or `NEXT_PUBLIC_` secret anywhere. The findings below are therefore mostly
about *defence in depth* and a small number of concrete defects — not a broken
security model.

Two items deserve action before any production launch:

1. **The Supabase session cookies are written without `HttpOnly` and without
   `Secure`** (A-1). The refresh/access token is JavaScript-readable, which
   contradicts the project's own stated model and turns any XSS into account
   takeover.
2. **The media upload route handler performs no authentication, no
   `aal2`/role check and no same-origin check, and buffers the whole body
   before any check** (A-2).

Both are fixed in the working tree, as are the five mediums. See the per-finding
`Status` notes and `tests/security/`.

### Risk table

| ID | Severity | Title | Area | Status |
|----|----------|-------|------|--------|
| A-1 | **High** | Supabase session cookies lack `HttpOnly` and `Secure` | Auth/cookies | Fixed |
| A-2 | **High** | Media upload route: no auth, no `aal2`/role, no CSRF, buffers body pre-auth | Route handler | Fixed |
| A-3 | Medium | Sign-in throttle keyed on spoofable `X-Forwarded-For`; unbounded map; MFA/reset unthrottled | Auth/rate limit | Fixed |
| A-4 | Medium | `sameOrigin()` treats a **missing** `Origin` as same-origin | CSRF | Fixed |
| A-5 | Medium | Reset flow puts Supabase tokens in the URL fragment and exchanges raw tokens in a POST body | Auth/token handling | Fixed |
| A-6 | Medium | No security headers / CSP / HSTS / frame denial on the admin | Transport/headers | Fixed |
| A-7 | Medium | Privileged server actions have no BFF-level role/`aal2` re-check | Authz (defence in depth) | Fixed |
| A-8 | Low | `readAdminSession()` does not enforce the cookie `exp`; the proxy excludes `/api` | Session | Fixed |
| A-9 | Low | Open redirect via `\` in `safeNext` (`/login?next=/\evil.com`) | Redirect | Fixed |
| A-10 | Low | Logout CSRF via `GET /api/auth/session-error` | CSRF | Fixed |
| A-11 | Low | Media `id` route param interpolated into an API path without validation | Input validation | Fixed |
| A-12 | Low | CSV filename reflected into `Content-Disposition` without sanitising CR/LF | Header injection | Fixed |
| A-13 | Low | Dev fallback session secret silently masks a short configured secret | Secrets | Fixed |
| A-14 | Low | `npm audit`: 1 critical + 1 low, both dev-only (eslint/shadcn toolchain) | Supply chain | Open |
| A-15 | Low | No CI for the admin app (no typecheck/lint/test/audit gate) | Supply chain | Fixed |
| A-16 | Low | Local `.env.local` is world-readable and holds the session and BFF secrets | Secrets | Open |

Correctness/robustness defects are in §4 (B-1…B-13). Recommended hardening and
optimisations are in §5. Controls that are already correct are listed in §6.

---

## 2. Findings (security)

### A-1 — High — Supabase session cookies are written without `HttpOnly` or `Secure`

**Status: Fixed.** `lib/auth/supabase/cookie-options.ts` now exports one
`SUPABASE_COOKIE_OPTIONS` object (`httpOnly: true`, `secure` in production,
`sameSite: "lax"`, `path: "/"`), passed to `createServerClient` by both
`lib/auth/supabase/server.ts` and `proxy.ts`. Regression tests:
`tests/security/cookie-options.test.ts`.

**Evidence.**
`lib/auth/supabase/server.ts:18-33` and `proxy.ts:70-85` create the Supabase
server client with a cookies adapter but **no `cookieOptions`**:

```ts
// lib/auth/supabase/server.ts
return createServerClient(config.url, config.publishableKey, {
  cookies: { getAll() {...}, setAll(cookiesToSet) { /* cookieStore.set(...) */ } },
})
```

With `@supabase/ssr@0.12.7`, missing `cookieOptions` falls back to the package
default (`node_modules/@supabase/ssr/dist/main/utils/constants.js:4-11`):

```js
DEFAULT_COOKIE_OPTIONS = { path: "/", sameSite: "lax", httpOnly: false, maxAge: 400*24*60*60 }
```

`applyServerStorage` merges that default and never adds `secure`
(`node_modules/@supabase/ssr/dist/main/cookies.js:462-471`). The file's own
comment claims the opposite — *"The resulting tokens stay in HttpOnly
cookies"* — and `AGENTS.md` states "no browser Supabase client is created".

**Impact.** The Supabase `sb-<ref>-auth-token` cookies (access **and refresh**
token, up to a 400-day `maxAge`) are readable by any JavaScript on the origin
and are sent without `Secure`. The same token is forwarded verbatim as
`Authorization: Bearer …` to FastAPI (`lib/api/http.ts:67-69`). Any XSS — or a
supply-chain/script-injection into the admin origin — exfiltrates a long-lived
refresh token and yields full staff API access. Missing `Secure` additionally
allows cleartext transmission on a mis-typed `http://` URL and defeats the
`__Host-` protection the app intends.

**Fix.** Pass explicit options to **both** clients:

```ts
cookieOptions: {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
},
```

Add a regression test asserting the `Set-Cookie` for the Supabase auth cookie
carries `HttpOnly` and `Secure` in production.

---

### A-2 — High — Media upload route handler has no auth, no `aal2`/role check, no same-origin check, and buffers the body before authenticating

**Status: Fixed.** `POST` now runs `sameOrigin` → `requireSessionUser()` (aal2)
→ `Content-Length` cap → body parse → 10 MB file cap → alt-text check, and the
`catch` preserves the API status instead of masking it as `400`. Regression
tests: `tests/security/media-upload.test.ts`.

**Evidence.** `app/api/admin/media/upload/route.ts:14-56`:

```ts
export async function POST(request: Request) {
  try {
    const form = await request.formData()               // 16 — no auth yet
    const file = form.get("file")
    ...
    const bytes = new Uint8Array(await file.arrayBuffer()) // 41 — whole body in memory
    const target = await requestMediaUpload({...})       // 44 — first token use (throws ApiError)
```

Unlike its siblings — `app/api/admin/enquiries/export/route.ts:11-18` calls
`requireSessionUser()` and checks `user.role !== "admin"`, and every
`app/api/auth/*` handler calls `sameOrigin()` — this route has no session
check, no role check, and no CSRF check.

**Impact.**
- **Unauthenticated DoS:** any anonymous caller forces the server to parse an
  unbounded multipart body and SHA-256 it into memory before the token is
  ever checked. App Router route handlers have no default body cap (the 1 MB
  server-action limit does not apply — the file's own comment says so).
- **Pre-MFA access:** an `aal1` (password-only) session has a Supabase cookie
  and therefore a token, so `authedRequest` proceeds; the route never requires
  `aal2`, unlike the proxy and `requireSessionUser`.
- **Error masking:** the `catch` maps the thrown `401` into HTTP `400`, hiding
  the authentication failure.

**Fix.** Guard before reading the body, and reject oversize files early:

```ts
if (!sameOrigin(request)) return authError(403, "forbidden", "This request came from another site.")
await requireSessionUser() // already redirects unless aal2
const form = await request.formData()
const file = form.get("file")
if (file instanceof File && file.size > 10 * 1024 * 1024) return /* 413/422 */
```

Only then call `file.arrayBuffer()`.

---

### A-3 — Medium — Sign-in throttle is bypassable and unbounded; MFA and reset are unthrottled

**Status: Fixed.** `clientIp()` in `lib/auth/route-helpers.ts` prefers a
configured `TRUSTED_IP_HEADER` and otherwise uses the right-most
`X-Forwarded-For` hop, never the spoofable first value. `lib/auth/throttle.ts`
is bounded (10k keys) with an expired-key sweep. `mfa/verify` is throttled per
IP and cleared on success; `reset-password/request` is throttled per email plus
IP. Regression tests: `tests/security/route-helpers.test.ts`,
`tests/security/throttle.test.ts`, `tests/security/auth-routes.test.ts`.

**Evidence.** `app/api/auth/sign-in/route.ts:36-48`:

```ts
const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
const throttleKey = `${email}|${ip}`
if (isThrottled(throttleKey)) { ... }
```

The throttle trusts the client-supplied first `X-Forwarded-For` value with no
trusted-proxy allow-list. `lib/auth/throttle.ts:9` holds an in-process `Map`
with no eviction for keys that are never retried. `/api/auth/mfa/verify` and
`/api/auth/reset-password/request` have no throttle at all.

**Impact.**
- Rotating `X-Forwarded-For` gives a fresh bucket per request → the 5-per-15-min
  limit is defeated; or set a guessed victim IP to lock them out.
- Unique `email|ip` keys grow the map without bound (memory DoS).
- A 6-digit TOTP can be hammered against `/api/auth/mfa/verify` if Supabase's
  own limits are relaxed; the reset endpoint can be used to spam a victim's inbox.

**Fix.** Derive the client IP from a trusted hop (platform header or a
configured trusted-proxy list) only; add a TTL sweep (or use a bounded LRU) to
the map; add throttles to `mfa/verify` (per session) and
`reset-password/request` (per email + IP). Note the file's own `shortcut:`
comment already flags the single-instance limitation — move to a shared store
when the BFF scales beyond one instance.

---

### A-4 — Medium — `sameOrigin()` treats a missing `Origin` as same-origin

**Status: Fixed.** `sameOrigin()` now fails closed: a missing `Origin`, an
unset `APP_BASE_URL` or a malformed one is treated as cross-origin. Regression
tests: `tests/security/route-helpers.test.ts`, and the route-level cases in
`tests/security/auth-routes.test.ts`.

**Evidence.** `lib/auth/route-helpers.ts:38-47`:

```ts
const origin = request.headers.get("origin")
if (!origin) return true
const expected = process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL).origin : new URL(request.url).origin
return origin === expected
```

**Impact.** Every BFF state-changing POST (`sign-in`, `mfa/*`,
`accept-invite`, `reset-password/*`, `sign-out`, `preview`) degrades to
SameSite-only CSRF protection whenever a context omits `Origin`. The fallback
also trusts the `Host`-derived `request.url` when `APP_BASE_URL` is unset.

**Fix.** For state-changing requests, treat a missing `Origin` as cross-origin
(or require a CSRF token), and fail closed when `APP_BASE_URL` is unset.

---

### A-5 — Medium — Reset flow puts Supabase tokens in the URL fragment and exchanges raw tokens in a POST body

**Status: Fixed.** The reset screen no longer reads `window.location.hash`, and
`app/api/auth/recovery/exchange/` was removed. `proxy.ts` exchanges the PKCE
`?code=` server-side before the page renders, so no token enters the browser
URL. Regression tests: `tests/security/reset-flow.test.ts`.

**Evidence.** `features/auth/reset-password-screen.tsx:41-52,79-101` reads
`access_token` and `refresh_token` from `window.location.hash` and posts them
to `/api/auth/recovery/exchange`, which calls `supabase.auth.setSession`
(`app/api/auth/recovery/exchange/route.ts:30-35`). The tokens sit in the URL
fragment until `window.history.replaceState` runs on line 85.

**Impact.**
- Fragments are not sent to the server, but they *are* readable by every script
  on the page, browser history/restore, and copy-paste. With no CSP (A-6), any
  injected or third-party script can lift a live refresh token before the
  cleanup runs.
- `/api/auth/recovery/exchange` accepts arbitrary `accessToken`/`refreshToken`
  and mints a server-side session. It is unthrottled and is a ready-made replay
  primitive for any leaked token — the same class A-1 makes easier to steal.

**Fix.** Prefer the PKCE `code` flow end to end (the proxy already handles the
`code` path at `proxy.ts:88-104`), so no token ever enters the browser URL.
If the implicit flow must stay, run the exchange and `replaceState` from an
inline pre-hydration script, add a CSP, and rate-limit the exchange route.

---

### A-6 — Medium — No security headers, CSP, HSTS or frame denial on the admin

**Status: Fixed.** `next.config.ts` sets `poweredByHeader: false` and adds
`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
`Permissions-Policy`, a report-only CSP with `frame-ancestors 'none'`, and HSTS
in production. Regression tests: `tests/security/security-headers.test.ts`.

**Evidence.** `next.config.ts` (all 20 lines) defines no `headers()`; a repo-wide
search finds no `Content-Security-Policy`, `X-Frame-Options`,
`Strict-Transport-Security` or `X-Content-Type-Options` anywhere in `admin/`.

**Impact.** The admin UI can be framed (clickjacking), responses lack
`nosniff`/HSTS, and there is no CSP to blunt XSS or to limit the blast radius of
A-1 and A-5. A page exporting enquiry CSV also has no `X-Content-Type-Options`.

**Fix.** Add a `headers()` block in `next.config.ts` (or set them at the edge)
with, at minimum, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Strict-Transport-Security`, `Referrer-Policy: strict-origin-when-cross-origin`
and a `Content-Security-Policy` with `frame-ancestors 'none'`. Roll the CSP out
in `Report-Only` first, then enforce. Also set `poweredByHeader: false`.

---

### A-7 — Medium — Privileged server actions have no BFF-level role/`aal2` re-check

**Status: Fixed.** Every exported action in `lib/actions/*.ts` now begins with
`requireRole("admin")` (privileged) or `requireSessionUser()` (editor-allowed,
which also enforces `aal2`). Regression test:
`tests/security/action-guards.test.ts` parses each file and fails on any
unguarded action.

**Evidence.** Every action in `lib/actions/*.ts` calls `authedRequest`, which
requires only *a* token (`lib/api/server.ts:87-98`) — no `requireRole`, no
`aal2`. Admin-only screens are guarded at the page level only
(`app/(dashboard)/users/page.tsx:10`, `enquiries/page.tsx:15`, `audit/page.tsx:10`).
The export route *does* re-check the role (`app/api/admin/enquiries/export/route.ts:13`),
so the pattern is inconsistent.

**Impact.** A directly POSTed action id reaches the backend for an Editor or a
pre-MFA `aal1` session with no BFF gate. If the backend independently rejects
role/`aal` (which it does today), this is a missing defence-in-depth layer
rather than an escalation; if any endpoint drifts, it becomes one. `AGENTS.md`
calls this out explicitly: hiding a button is never security, and the backend
is the authority — but a second cheap check at the action boundary is worth it.

**Fix.** Call `requireRole("admin")` (or at least `requireSessionUser()` for the
`aal2` assertion) at the top of each privileged action.

---

### A-8 — Low — `readAdminSession()` ignores the cookie `exp`; the proxy excludes `/api`

**Status: Fixed.** `readAdminSession()` now returns `null` when the signed
cookie is expired, so route handlers that bypass the proxy matcher enforce the
same boundary. Regression test: `tests/security/session-expiry.test.ts`.

**Evidence.** `lib/auth/server.ts:31-41` returns any verifiable session without
checking `isExpired`; only `proxy.ts:52` does. The proxy matcher excludes `api`
(`proxy.ts:136`), so route handlers never see that check.

**Impact.** A stolen/replayed signed cookie with a past `exp` is accepted by
route handlers as long as the Supabase token still validates. Bounded by the
Supabase token lifetime, so low.

**Fix.** `if (!session || isExpired(session)) return null` in `readAdminSession`.

---

### A-9 — Low — Open redirect via backslash in `safeNext`

**Status: Fixed.** `safeNext()` moved to `lib/auth/safe-next.ts` and now
rejects backslashes as well as absolute and protocol-relative URLs. Regression
test: `tests/security/safe-next.test.ts`.

**Evidence.** `features/auth/sign-in-screen.tsx:32-34`:

```ts
return value?.startsWith("/") && !value.startsWith("//") ? value : "/"
```

`/\evil.com` passes both checks; browsers normalise `\` to `/`, so
`router.replace("/\\evil.com")` can leave the site. Reachable via
`/login?next=/\evil.com`.

**Fix.** Reject `value.includes("\\")`, or validate with
`new URL(value, origin).origin === origin`.

---

### A-10 — Low — Logout CSRF via `GET /api/auth/session-error`

**Status: Fixed.** The route now requires a same-origin initiator
(`Sec-Fetch-Site: same-origin` or `none`, falling back to `Origin`/`Referer`
against `APP_BASE_URL`) before signing out or clearing the cookie; a
cross-site embed gets `403`. Regression test:
`tests/security/session-error.test.ts`.

**Evidence.** `app/api/auth/session-error/route.ts:8-29` performs
`supabase.auth.signOut()` and clears the admin cookie on an unauthenticated
`GET`. A third-party page can embed `<img src="/api/auth/session-error">` to
sign the victim out.

**Impact.** Nuisance only (no data exposure), but a real CSRF.

**Fix.** Move the clear to a `POST` with `sameOrigin(request)`, or require a
same-origin initiator.

---

### A-11 — Low — Media `id` route param interpolated into the backend URL without validation

**Status: Fixed.** `lib/api/media.ts` validates the `id` as a UUID and builds
every media path through one helper, so a traversal param never reaches
`fetch`. Regression test: `tests/security/redirect-and-paths.test.ts`.

**Evidence.** `lib/api/media.ts:46` and `app/api/admin/media/[id]/file/route.ts:13`
build `${MEDIA_PATH}/${id}/signed-url` from a raw route param; `buildUrl`
(`lib/api/http.ts:36-38`) passes it to `fetch`, which normalises `..` segments.

**Impact.** An encoded `%2e%2e%2f` can retarget the request at other
`/api/v1/...` paths on the API origin (endpoint confusion). Same-origin and
token-scoped, so limited.

**Fix.** Validate `id` is a UUID before interpolation, or `encodeURIComponent(id)`.

---

### A-12 — Low — CSV filename reflected into `Content-Disposition` without sanitising CR/LF

**Status: Fixed.** `exportEnquiries()` sanitises the backend filename
(`[^\w.-]` to `_`) before the export route writes the header. Regression test:
`tests/security/redirect-and-paths.test.ts`.

**Evidence.** `lib/api/enquiries.ts:95` extracts the filename with
`/filename="?([^";]+)"?/i` (the class matches `\r`/`\n`), and
`app/api/admin/enquiries/export/route.ts:35` writes it into the response header.

**Impact.** A disposition header containing CR/LF would inject response
headers. Backend-controlled, so low.

**Fix.** `filename.replace(/[^\w.\-]/g, "_")` before use.

---

### A-13 — Low — Dev fallback session secret silently masks a short configured secret

**Status: Fixed.** `sessionSecret()` throws when `BFF_SESSION_SECRET` is
present but shorter than 32 characters in any environment; the dev fallback is
used only when it is unset. `.env.example` leaves it commented out. Regression
test: `tests/security/session-secret.test.ts`.

**Evidence.** `lib/auth/session-cookie.ts:27-35`:

```ts
if (configured && configured.length >= 32) return configured
if (process.env.NODE_ENV !== "production") return DEV_FALLBACK_SECRET
throw new Error("BFF_SESSION_SECRET must be at least 32 characters in production.")
```

**Impact.** Outside production, a configured-but-too-short secret silently
falls back to the well-known public constant. Dev-only, but it hides
misconfiguration that could ship.

**Fix.** Throw whenever `BFF_SESSION_SECRET` is present but shorter than 32
characters, in every environment.

---

### A-14 — Low — `npm audit`: 1 critical + 1 low, both dev-only

**Evidence.** `npm audit` reports:

- **critical** `cross-spawn@7.0.6` — command injection on Windows when spawning
  batch files (`GHSA-ghv9-86vm-4v8m`, and two related highs). Reached via
  `eslint@9.39.5` and `shadcn@4.23.1` (both `devDependencies`) → **not shipped
  in the production runtime**.
- **low** `minimatch@11.0.9` — matcher-cache key bypass (`GHSA-3924-r96c-gp9w`).
  Reached via `eslint-config-next`/`shadcn` (dev-only).

**Impact.** Developer/CI machines only; the deployed app does not include these
packages. Still worth clearing so the audit gate can be made blocking.

**Fix.** `npm audit fix` (both are reported fixable), then pin and add a
Renovate/Dependabot cadence.

---

### A-15 — Low — No CI for the admin app

**Status: Fixed (2026-12-11).** `.github/workflows/admin-ci.yml` runs on
`admin/**` changes in three jobs: `quality` (`npm ci`, `typecheck`, `lint`,
`test`, `build`) and `e2e` (the five Playwright journeys against the stub API)
are blocking; `secret-scan` runs a full-history gitleaks scan. The dependency
audit (`npm audit --omit=dev --audit-level=high`) is present but advisory until
A-14 clears the known toolchain advisories — the critical is `cross-spawn` via
`shadcn`, which `package.json` lists under `dependencies` though it is only a
CLI. Make that step blocking when A-14 closes.

**Evidence.** `.github/workflows/` contains only `backend-ci.yml`. The admin has
`typecheck`, `lint`, `test`, `e2e` and `format:check` scripts
(`package.json:5-19`) but nothing runs them automatically.

**Impact.** Type, lint, accessibility and dependency regressions can merge
unseen; the `npm audit` items above have no gate to catch them.

**Fix.** Add `admin-ci.yml` gating `npm ci && npm run typecheck && npm run lint
&& npm run test && npm run build` (and `npm audit --omit=dev --audit-level=high`,
a gitleaks secret scan, and Playwright once the e2e specs have real cases).

---

### A-16 — Low — Local `.env.local` is world-readable and holds the session and BFF secrets

**Evidence.** `admin/.env.local` is mode `-rw-r--r--` and sets non-empty
`BFF_SESSION_SECRET` and `BFF_SHARED_SECRET` (plus the Supabase URL/publishable
key). It is correctly gitignored (`admin/.gitignore:38`), so it is not
committed.

**Impact.** On a shared host or CI runner, any local user can read the secret
that signs the admin session cookie and the shared secret that authenticates the
BFF to the audit endpoint.

**Fix.** `chmod 600` the file, and keep real values only in the platform
environment or a secret manager. Rotate the current values if the file has ever
been shared.

*Note: a similar raw-secrets exposure exists at `Backend/.env`; it is outside
this review's scope but is worth addressing on the same pass.*

---

## 3. What enables the high-severity items

A-1, A-5 and A-6 compound. Non-`HttpOnly` cookies (A-1) mean any script on the
origin reads the refresh token; no CSP (A-6) means there is no mitigation layer;
tokens-in-fragment (A-5) give a second, history-leaking copy. Fixing A-1 (cookie
flags) and A-6 (CSP) removes most of the practical risk even before A-5 is
reworked.

---

## 4. Correctness and robustness defects

These are bugs rather than security holes, reported because the brief asked for
"every aspect". Severity here is *functional* impact.

### B-1 — High (functional) — A newly added project image is saved without `sort_order`, so the draft fails validation

**Evidence.** `config/project-fields.ts:55-83` declares the project `media`
record-list with only `media_id` and `role` (the comment admits the gap:
`// shortcut: the row order becomes each item's sort_order when the transport
lands.`). `features/content/record-list-field.tsx` `emptyRow()` seeds only the
declared fields, and `lib/api/content.ts:167-175` `contentPayload()` never adds
`sort_order`. The wire type requires it: `lib/api/schema.d.ts:3231-3236`
`ProjectMediaInput: { media_id; role; sort_order }`, and `Backend/docs/openapi.yaml`
marks it `required: [media_id, role, sort_order]` with no default.

**Impact.** Adding an image to a project that had none sends
`media: [{media_id, role}]` and the backend rejects the save (`422`). Existing
rows survive because they already carry the server's `sort_order`.

**Fix.** Derive `sort_order` from the row index in the media field (or in
`contentPayload`) before sending.

### B-2 — Medium — Dashboard layout blocks on an N+1 picker load and re-runs it on every save

**Evidence.** `app/(dashboard)/layout.tsx:21` awaits
`loadPickerRecords()` with no Suspense boundary; `lib/api/pickers.ts:16-21`
issues one detail read per service, category, project and proof item, plus
every media row. Every server action calls `revalidatePath(...)`, which
re-executes the layout.

**Impact.** First paint and post-save refresh block on dozens of API calls
before the shell paints; the sidebar/topbar cannot stream.

**Fix.** Render the shell immediately and wrap the picker-data subtree (or the
provider) in `<Suspense>`, or seed the provider from the client query
(TANSTACK_PLAN.MD slice 1 already moved this to Query — finish the job).

### B-3 — Medium — Recording an approval leaves the superseded approval showing "Active"

**Evidence.** `features/approvals/approvals-screen.tsx:190-193` only prepends
the new row; the backend revokes the prior approval for that version in the
same transaction (the screen says so at `:455`).

**Impact.** Two approvals render as Active for the same record until the 60 s
`refetchInterval` runs.

**Fix.** In the cache updater, mark prior approvals for the same version id as
revoked, or `invalidateQueries` on success.

### B-4 — Medium — Unsaved edits are guarded on tab close only, not in-app navigation

**Status: Fixed (2026-12-11).** `components/shared/unsaved-changes-guard.tsx`
intercepts in-app link clicks and the browser Back button with a
stay/discard/save dialog, and keeps the platform prompt for reload and tab
close; `sections-editor`, `settings-screen` and `collection-screen` use it.

**Evidence.** `features/content/sections-editor.tsx:70-80`,
`features/settings/settings-screen.tsx:90-100` and
`features/content/collection-screen.tsx:562-572` register only `beforeunload`.
Clicking a sidebar link or `router.push` discards the draft silently.
`AGENTS.md` requires a warning before leaving with unsaved changes.

**Fix.** Also intercept client-side navigation while dirty.

### B-5 — Medium — "First replied" is edited in the browser timezone but rendered in Europe/London

**Evidence.** `features/enquiries/enquiries-screen.tsx:93-95` slices the UTC ISO
string for the editor; `:474` saves with `new Date(...).toISOString()`
(browser-local interpretation). Rendering uses `lib/time.ts` pinned to
`Europe/London`.

**Impact.** For a London admin in BST the value shifts by an hour between the
card and the editor, and is wrong for any non-London browser.

**Fix.** Convert to/from London local on read/write.

### B-6 — Medium — Server field-level validation errors are discarded

**Evidence.** `lib/api/errors.ts:50-57` parses `error.fields`, but
`lib/actions/result.ts:6-10` `actionFailure()` keeps only `message`/`kind`, and
`features/content/collection-screen.tsx` renders a single top alert. No input
gets `aria-invalid`; `required` on the controls
(`features/content/field-renderer.tsx:107`) is inert because the form is never
submitted (`features/content/field-group-form.tsx`).

**Impact.** A `422` tells the user a save failed but not where; the registry's
`required`/`maxLength` rules never surface client-side.

**Fix.** Thread `error.fields` through `ActionResult` and highlight the matching
fields, or add schema validation before submit.

### B-7 — Medium — `CollectionScreen` re-renders its whole tree on every keystroke and ships a heavy client bundle

**Evidence.** `features/content/collection-screen.tsx` is 1,738 lines; every
edit replaces a nested `viewState` object, `snapshot` and derived field arrays
are rebuilt each render, and `visibleRecords.filter` runs each render, with no
`React.memo`/`useMemo`. It pulls `framer-motion` + `@dnd-kit/*` into every
collection route. `@tiptap/*`, `motion` (duplicate of `framer-motion`) and
`date-fns` appear unused in the source.

**Impact.** Typing latency grows with record count; the editor bundle is large.

**Fix.** Memoise per-record rows and derived groups; keep field state local;
drop unused dependencies.

### B-8 — Medium — Working-hours switches have no accessible name

**Evidence.** `features/content/working-hours-field.tsx:113-118` renders
`<SwitchControl label={closed ? "Closed" : "Open"} />` with no accessible name,
and `components/shared/switch-control.tsx:33-39` places the label text in a
sibling `<span>` not associated with the `role="switch"` button.

**Impact.** Screen-reader users hear seven unnamed switches — a WCAG 4.1.2
failure, and `AGENTS.md` makes WCAG 2.2 AA a requirement.

**Fix.** Pass the day name as `aria-label`/`aria-labelledby` to the control.

### B-9 — Low — Sign-out treats any HTTP response as success

**Evidence.** `components/layout/user-menu.tsx:31-40` awaits `fetch(...)`;
`fetch` resolves on `5xx`, and `useActionToast.track` only reacts to rejection,
so a failed logout still shows "Signed out" and redirects.

**Fix.** Check `response.ok` and throw on failure.

### B-10 — Low — Debounce timers are never cleared on unmount

**Evidence.** `features/content/media-screen.tsx:148,258-262` and
`features/enquiries/enquiries-screen.tsx:351,432-435` store `setTimeout` in a
ref with no cleanup, so a pending search can update state after unmount.

**Fix.** Clear the timer in a `useEffect` cleanup.

### B-11 — Low — Loading skeletons diverge from the real screens

`app/(dashboard)/enquiries/loading.tsx` and
`app/(dashboard)/media/loading.tsx` show different copy and control counts from
the screens they precede. Align them.

### B-12 — Low — `ToastProvider` hard-codes the light theme

**Status: Fixed (2026-12-11).** `components/providers/toast-provider.tsx:10`
now sets `theme="system"`, so the toaster follows the app's colour scheme.

`components/providers/toast-provider.tsx:10` sets `theme="light"` while the app
ships `dark:` variants throughout. Drop the prop or derive it from the theme.

### B-13 — Low — Partial numeric input is stored as `NaN` and serialised to `null`

`features/content/field-renderer.tsx:111-114` converts a partial value like
`"-"` or `"1e"` to `NaN`, which renders as `"NaN"` and serialises to `null`.
Guard with `Number.isNaN` (keep the raw string) or clamp on blur.

---

## 5. Best practices and optimisation

**Security hardening**

1. **Fix A-1 first.** Set `cookieOptions` on both Supabase clients, then add a
   test asserting `HttpOnly`/`Secure` on the auth cookie.
2. **Add a `headers()` block** in `next.config.ts` (A-6) and roll out a CSP with
   `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` in
   report-only, then enforce. Use a per-request nonce if any inline script is
   needed.
3. **Centralise route-handler auth.** A single `withStaff(handler)` wrapper that
   enforces `sameOrigin` + `requireSessionUser()` (and a role when required)
   would have prevented A-2 and keeps future routes consistent.
4. **Add a CSRF token** (double-submit cookie) for state-changing BFF routes, or
   at least treat a missing `Origin` as cross-origin (A-4).
5. **Trusted-proxy configuration** for `X-Forwarded-For`, and a shared rate-limit
   store once the BFF runs more than one instance (A-3).
6. **Prefer PKCE over implicit** for the reset flow so no token enters the URL
   (A-5).
7. **Fail-closed secret handling** (A-13): reject any short configured secret in
   every environment.
8. **Keep the browser free of secrets.** This is already true — preserve it:
   never prefix a Supabase key or backend URL `NEXT_PUBLIC_`, and never create a
   browser Supabase client.
9. **Prefer SameSite=Strict** for the admin session cookie; the app is form-first
   and not embedded, so the audit's `lax` is only needed if cross-site top-level
   navigation back into the panel must keep the session.

**Supply chain and CI**

10. **Add `admin-ci.yml`** (A-15): `npm ci`, `typecheck`, `lint`, `test`,
    `build`, `npm audit --omit=dev --audit-level=high`, and a gitleaks scan.
11. **Resolve the audit items** (A-14) and add Renovate/Dependabot with a weekly
    cadence and grouped PRs.
12. **Remove unused dependencies** — `@tiptap/*`, one of `motion`/`framer-motion`,
    and `date-fns` if unused — to shrink the bundle and the attack surface
    (B-7). Confirm before removing (some are named in `AGENTS.md` as approved).

**Reliability and performance**

13. **Stream the dashboard shell** and move picker data behind Suspense or the
    client Query cache (B-2).
14. **Memoise the collection editor** and split the large client bundle (B-7).
15. **Surface field-level errors** (B-6) and add real client validation so
    `required`/`maxLength` are enforced before the round trip.
16. **Guard in-app navigation** for unsaved changes (B-4).
17. **Normalise time zones** at the boundary — store/compare UTC, present and
    edit in `Europe/London` (B-5).

**Logging and observability**

18. **Do not `console.error` raw errors** in client code
    (`components/layout/user-menu.tsx:37`); send a client-safe message and, if
    needed, a scrubbed report. No PII or tokens in logs — the BFF already hashes
    emails for the audit call (`lib/auth/audit.ts:8-10`); keep that discipline.

**Accessibility**

19. **Make WCAG 2.2 AA a merge gate** (axe in Playwright/Vitest). B-8 is exactly
    the class of defect that gate would catch.

---

## 6. Controls that are already correct

Worth recording so they are not weakened later:

- **BFF session cookie** (`lib/auth/session-cookie.ts`): HMAC-SHA256, length
  check before `timingSafeEqual`, strict `{sub, aal, exp}` shape validation,
  base64url (no `.` ambiguity), and a `__Host-` prefix with `Secure`
  (`HttpOnly`, `SameSite=Lax`) in production.
- **No secrets in the browser:** no `NEXT_PUBLIC_` usage anywhere (only a
  comment), no browser Supabase client, token held only server-side.
- **Server-only transport** (`lib/api/http.ts`, `lib/api/server.ts`): fixed
  `API_ORIGIN`, `cache: "no-store"`, timeouts, no retry of writes.
- **Role from the backend only** (`lib/auth/server.ts` `requireSessionUser`,
  `toSessionUser`); `requireRole` guards admin pages; the sidebar hides links
  as convenience, not as the control.
- **No XSS sinks:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval`,
  `new Function` or `document.write` in the repo; React escapes by default.
- **Invite token handling:** moved from the URL into an `HttpOnly` cookie and
  redirected clean in `proxy.ts:55-64`.
- **BFF shared secret** is sent only to `POST /auth/audit`
  (`lib/api/http.ts:71-73`), never on ordinary requests.
- **Audit privacy:** emails are SHA-256 hashed before leaving the BFF
  (`lib/auth/audit.ts:8-10`).
- **Preview mode** (`lib/auth/env.ts:29-35`) is gated to
  `NODE_ENV !== "production" && AUTH_PREVIEW === "1" && no Supabase config`, so
  it cannot grant access in production or when Supabase is configured.
- **Env hygiene:** only `.env.example` files are tracked; `.env*` is gitignored
  (`admin/.gitignore:37-39`).
- **Type safety:** `tsc --noEmit` is clean; strict mode on.

---

## 7. Suggested priority order

1. A-1 (cookie flags) — one-line change, highest leverage. **Done.**
2. A-2 (upload route guard) — small change, removes an anonymous DoS and a
   pre-MFA path. **Done.**
3. A-6 (security headers) — config change, blunts A-1/A-5. **Done.**
4. A-15 + A-14 (admin CI + dependency fixes) — makes everything above
   regression-proof. **A-15 done; A-14 open.**
5. A-3, A-4, A-5 (throttle, CSRF strictness, PKCE) — hardening. **Done.**
6. B-1 (project `sort_order`) and B-3/B-4/B-5/B-6 — user-visible correctness.
   **B-1, B-3, B-5, B-6 open; B-4 fixed (2026-12-11).**
7. A-7…A-16, B-2, B-7…B-13 — defence in depth, performance and polish.
   **A-7…A-13, A-15 and B-12 done; A-14, A-16 and the other B items open.**

---

*End of review. This document covers `admin/` only. The FastAPI backend has a
separate review at `Backend/docs/security-review.md`.*
