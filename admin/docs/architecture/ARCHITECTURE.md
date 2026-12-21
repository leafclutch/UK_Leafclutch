# Architecture — Leafclutch Admin

How the admin app is put together, derived from the source in `admin/`.

- **Framework:** Next.js 16 App Router, React 19, TypeScript strict.
- **Scope:** this document covers `admin/` only. The FastAPI service is described in
  `Backend/docs/backend.md`; its contract is `Backend/docs/api.md` and
  `Backend/docs/openapi.yaml`.
- **Related documents:** [`AUTH.md`](../auth/AUTH.md) (sign-in and session),
  [`DESIGN.MD`](../design/DESIGN.MD) (the UI contract), [`CODE_MAP.md`](CODE_MAP.md)
  (folder structure and where to find X), [`REVIEW_GUIDE.md`](../reviews/REVIEW_GUIDE.md)
  (how to review), [`adr/`](../adr/) (why the structure is this way).

**Diagram notation.** The diagrams below are data-flow diagrams. A rounded node
is a process, a `[( )]` node is a data store, a plain box is an external entity
or a boundary, and every arrow is a labelled data flow.

---

## 1. System shape

The admin is a **server-side BFF** in front of FastAPI. The browser never holds
a Supabase key or the API token; everything the browser sees passes through the
Next.js server.

```mermaid
flowchart LR
    Staff["Staff browser"]

    subgraph BFF["Next.js admin — server-side BFF (trust boundary)"]
        Gate["proxy.ts<br/>route gate, Supabase refresh"]
        Render["Server Components<br/>read pages"]
        Act["Server Actions<br/>writes"]
        Handlers["Route handlers<br/>/api/auth/*, media, CSV export"]
        Http["lib/api/http.ts<br/>the only FastAPI client"]
    end

    Auth["Supabase Auth"]
    API["FastAPI /api/v1"]
    DB[("Postgres")]
    Store["Supabase Storage"]

    Staff -->|"HTML/RSC, same-origin form posts"| Gate
    Gate --> Render
    Gate --> Handlers
    Render -->|"read"| Http
    Act -->|"write"| Http
    Handlers -->|"sign-in, TOTP, reset"| Auth
    Http -->|"Authorization: Bearer access token"| API
    API -->|"JWKS verify"| Auth
    API -->|"SQLAlchemy async"| DB
    API -->|"signed upload/read URL"| Store
    Handlers -->|"PUT bytes / redirect"| Store
    Auth -.->|"Set-Cookie: sb-* HttpOnly"| Gate
```

Two rules hold everywhere:

1. **No browser Supabase client.** `lib/auth/env.ts` states every value is
   server-only and must never be `NEXT_PUBLIC_`. Tokens live in HttpOnly
   cookies managed by `@supabase/ssr` (`lib/auth/supabase/server.ts`,
   `lib/auth/supabase/cookie-options.ts`).
2. **The backend is the authority on identity and role.** The signed admin
   cookie carries only `{sub, aal, exp}`; `requireSessionUser()` calls
   `GET /auth/me` and maps the backend's role (`lib/auth/server.ts:101-141`).

---

## 2. Data flow diagrams

### 2.1 Read path — a page render

```mermaid
flowchart LR
    B["Staff browser"] -->|"GET /<screen>"| G["proxy.ts<br/>signed-cookie check, Supabase refresh"]
    G -->|"allowed"| R["Server Component<br/>requireSessionUser()"]
    R -->|"sub from signed cookie"| Auth["GET /auth/me"]
    Auth --> A["FastAPI"]
    A -->|"role, profile"| R
    R -->|"loadCollection() etc. — use cache: private"| H["lib/api/http.ts"]
    H -->|"Bearer token, /api/v1/admin/..."| A
    A -->|"SQLAlchemy async"| D[("Postgres")]
    D -->|"rows"| A
    A -->|"JSON summaries"| H
    H -->|"toRecord() wire → domain"| R
    R -->|"HTML + RSC payload"| B
    G -.->|"no or expired cookie → /login"| B
```

A read is cached per session in the Next.js client cache (`"use cache: private"`,
`cacheLife({ stale: 300 })`); a revisit renders from that cache instead of a fresh
server round trip. The cookie read behind the token is the dynamic marker —
`"use cache: private"` forbids `connection()`, so those loaders do not call it.

### 2.2 Write path — a form save

```mermaid
flowchart LR
    C["Client form"] -->|"invoke server action"| S["lib/actions/*<br/>requireSessionUser() / requireRole()"]
    S -->|"authedRequest()"| H["lib/api/http.ts"]
    H -->|"write, /api/v1/..."| A["FastAPI"]
    A -->|"guard, audit, version row"| D[("Postgres")]
    D -->|"committed"| A
    A -->|"200 + new version"| H
    H -->|"unwrapResult()"| S
    S -->|"revalidateContent() → revalidatePath + updateTag"| V["Read cache"]
    V -.->|"invalidated"| R["Re-rendered read"]
    S -->|"toast + refreshed data"| C
```

A server action re-checks the session itself, because a client can invoke an
action directly without going through the UI. Content reads carry
`cacheTag(contentTag(collection))`; every content write goes through
`revalidateContent()` → `revalidatePath(path)` **and** `updateTag(tag)` for
read-your-writes (`lib/actions/content.ts`).

### 2.3 Media upload

```mermaid
flowchart LR
    U["Browser (media screen)"] -->|"POST /api/admin/media/upload ≤10 MB"| RH["Route handler<br/>sameOrigin(), then requireSessionUser() aal2<br/>before the body is read"]
    RH -->|"request upload URL"| A["FastAPI"]
    A -->|"signed PUT URL"| RH
    RH -->|"PUT bytes"| ST[("Supabase Storage")]
    RH -->|"complete media record"| A
    A --> D[("Postgres")]
    RH -->|"201 media record"| U
```

Uploads are bounded and authorised **before** the body is buffered. Public
uploads require alt text; private media is read through a short-lived signed
URL redirect (`GET /api/admin/media/[id]/file`), never by exposing a storage key.

---

## 3. Request paths

| Kind | Entry point | Guard | Data path |
|------|-------------|-------|-----------|
| Page render | `app/(dashboard)/*/page.tsx` (Server Component) | `proxy.ts`, then `requireSessionUser()` in the layout/pages | `lib/api/*` → `authedRequest()` → FastAPI |
| Client read / filter / page | Client screen → server action in `lib/actions/*` | `requireSessionUser()` or `requireRole("admin")` inside the action | `lib/api/*` → `authedRequest()` |
| Content / user / enquiry write | Client form → server action | `requireRole("admin")` or `requireSessionUser()` | `lib/api/*` → FastAPI → `revalidatePath()` |
| Media upload (≤10 MB) | `POST /api/admin/media/upload` route handler | `sameOrigin()`, then `requireSessionUser()` (aal2) **before the body is read** | request upload URL → `PUT` to Storage → complete |
| Enquiry CSV export | `GET /api/admin/enquiries/export` | `requireSessionUser()`, then `role === "admin"` | FastAPI CSV, streamed back |
| Open a media file | `GET /api/admin/media/[id]/file` | `requireSessionUser()` | short-lived signed URL redirect |
| Auth | `app/api/auth/*`, `app/auth/confirm` | route-specific; all state-changing posts use `sameOrigin()` | Supabase Auth and/or FastAPI |

Route handlers are **outside** the proxy matcher
(`proxy.ts:136-140`), so each one re-checks the session itself. Server actions
also re-check, because a client can invoke an action directly.

---

## 4. Layers

| Path | Responsibility |
|------|----------------|
| `proxy.ts` | Middleware. Public-path allowlist, signed-cookie check, Supabase session refresh, recovery-code exchange, invite-token cookie, login redirects. |
| `app/` | Routes. `(dashboard)` is the authenticated shell; `login`, `no-access`, `admin/accept-invite`, `admin/reset-password`, `auth/confirm` are public. `api/` holds route handlers. |
| `features/` | Domain screens and editors (`content`, `dashboard`, `enquiries`, `faqs`, `policies`, `projects`, `proof`, `services`, `settings`, `auth`, `approvals`). |
| `components/` | `ui/` shadcn-on-Base-UI primitives, `layout/` shell, `shared/` cross-feature pieces, `providers/` client context. |
| `config/` | Navigation, search index, and the field registry that drives every form. |
| `lib/api/` | `server-only` transport and one module per resource. Generated types in `schema.d.ts`. |
| `lib/actions/` | `"use server"` wrappers. They add guards, call `lib/api/*`, and `revalidatePath()` after writes. |
| `lib/auth/` | Session cookie, Supabase server client, route helpers, throttle, audit. |

`lib/api/http.ts` is the only place that calls FastAPI. It prefixes
`/api/v1`, forwards the bearer token, sets a 30 s timeout, maps errors through
`toApiError()`, and never retries a write (`lib/api/http.ts:50-119`).

---

## 5. Rendering and client state

- **Server Components by default.** Add `"use client"` only for hooks, browser
  APIs or event handlers. The client boundary is per screen.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching`; pages
  that read the session or the network export `const instant = false` (for
  example `app/(dashboard)/page.tsx:31`). That only opts out of instant-navigation
  validation; the caching decision and Phase 2 are in
  [ADR 0010](../adr/0010-instant-navigation-caching.md).
- **Reads are cached per session.** The page-facing loaders in `lib/api/*`
  (`loadCollection`, `loadSingleton`, `loadSections`, `listMedia`,
  `listMediaPage`, `listEnquiryPage`, `listAuditPage`, `listApprovals`,
  `loadApprovalTargets`, `listUsers`, `listInvites`, `loadPickerRecords`,
  `loadDashboard`) are `"use cache: private"` with a five-minute stale window
  (`cacheLife({ stale: 300 })`; picker records cache indefinitely), so a
  revisited screen renders from the client cache instead of a fresh server
  round trip. `"use cache: private"` forbids `connection()`, so those loaders no
  longer call it; the cookie read behind the token is the dynamic marker.
- **Writes revalidate their reads.** Content reads carry
  `cacheTag(contentTag(collection))`; every content write goes through
  `revalidateContent()` → `revalidatePath(path)` **and**
  `updateTag(tag)` for read-your-writes (`lib/actions/content.ts`). The `[id]`
  editor routes read the single record (`readContent`) instead of the cached
  list, so a freshly created record opens without waiting for the list cache.
- **Providers** (`app/layout.tsx`, `app/(dashboard)/layout.tsx`):
  - `QueryClientProvider` — 30 s stale time, one retry for network/5xx only,
    no mutation retries (`components/providers/app-providers.tsx`).
  - `SessionProvider` — the `SessionUser` resolved on the server by
    `requireSessionUser`, a `"use cache: private"` read (5-minute stale) so the
    layout is not a per-navigation dynamic hole.
  - `PickerRecordsProvider` — cross-screen picker records, fetched client-side
    through `loadPickerRecordsAction` (optional server seed) and cached for 5
    minutes.
  - `ToastProvider` — sonner.
- **Query keys** live in `lib/api/query-keys.ts`. A mutation invalidates an
  exact key (list, detail, pickers) instead of the whole cache.
- The dashboard layout does not await picker records; `PickerRecordsProvider`
  fetches them client-side so they never block the shell. Sign-out clears the
  TanStack Query cache and hard-navigates (`lib/navigate.ts`) so the Next client
  router cache is dropped before another user can sign in on the same tab.

### Content reads are N+1 by design

List endpoints return summaries, not editable payloads. `loadCollection()`
reads the list, then one detail per record
(`lib/api/content.ts:63-72`). The same pattern appears in `loadPickerRecords()`.
This is acceptable while collections are tens of records. The dashboard does
not fan out: `loadDashboard()` reads one aggregate response from
`GET /admin/dashboard`
([`BACKEND_KNOWN_ISSUES.MD`](../reviews/BACKEND_KNOWN_ISSUES.MD) §3), and `§2`
of the same file lists the index gaps for the admin list reads.

---

## 6. Content model

- **Collections** are the backend's union type
  (`lib/api/schema.d.ts:2853`): `page-sections`, `services`,
  `service-categories`, `projects`, `proof-items`, `faqs`, `legal-pages`,
  `products`, `site-settings`.
- **Content state is derived, not stored.** A version is only `draft` or
  `in_review`; the UI computes `published` and `unpublished_changes` from the
  draft/published version pointers (`lib/content-state.ts:27-38`). See
  [ADR 0005](../adr/0005-derived-content-state.md).
- **Forms are registry-driven.** `config/*-fields.ts` describe labels, controls,
  limits and publish requirements. `features/content/field-renderer.tsx` maps a
  `FieldDefinition` to a control; `field-group-form.tsx` renders a group.
  Adding a field is a config change, not a bespoke component. See
  [ADR 0004](../adr/0004-registry-driven-forms.md).
- **Cross-screen references** (a section's services, a project's images, a
  service's group) are stored as ids and resolved through the picker records
  (`lib/types/pickers.ts`, `lib/api/pickers.ts`).
- **Screens** map to collections in `config/content-kinds.ts` and
  `config/navigation.ts`; the same maps drive role-aware navigation and search
  (`config/search.ts`).

---

## 7. Server-side enforcement (where to add a check)

| Need | Put it in |
|------|-----------|
| Hide a route by role | `config/navigation.ts` (menu) **and** `requireRole()` in the page |
| Guard a write | The server action in `lib/actions/*` |
| Guard a route handler | The handler itself (the proxy does not match `/api`) |
| Add a FastAPI call | `lib/api/<resource>.ts`, using `authedRequest()` |
| Map an error for staff | `lib/api/errors.ts` (`describeApiError`) |
| Add a form field | The relevant `config/*-fields.ts` |

Defence in depth is deliberate: a hidden menu item is not authorisation, and a
server action is directly callable. The layers, in order, are: the proxy (page
gate), `requireSessionUser()` / `requireRole()` (page and action), the route
handler's own check, the same-origin check on state-changing posts, and finally
the backend's own role and `aal2` enforcement — which is the only one that
actually authorises anything.

---

## 8. Configuration and secrets

Every value below is **server-only**; none may be prefixed `NEXT_PUBLIC_`.

| Variable | Required | Effect when missing |
|----------|----------|---------------------|
| `API_ORIGIN` | yes | `authedRequest` throws `configuration_error` |
| `APP_BASE_URL` | yes | `sameOrigin()` fails closed, so every form post is 403 |
| `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` | for real auth | auth routes return 503; preview may be used locally |
| `BFF_SESSION_SECRET` | production | throws; dev uses a fixed fallback; short values always throw |
| `BFF_SHARED_SECRET` | optional | auth audit is skipped if unset |
| `TRUSTED_IP_HEADER` | optional | falls back to the right-most `X-Forwarded-For` |
| `AUTH_PREVIEW` | optional | preview off |

`lib/auth/env.ts` is the single reader of these values. `.env.example` lists
them; `.env.local` is gitignored (`admin/.gitignore:38`). See
[`AUTH.md`](../auth/AUTH.md) §10 for how each one affects auth.

---

## 9. Error handling and observability

- **One transport, one error shape.** `lib/api/http.ts` maps a non-OK response
  into an `ApiError` carrying the backend's `{code, message, fields,
  request_id}` envelope and a client-facing kind (`network_error`,
  `request_timeout`, `configuration_error`, …).
- **Staff-facing copy.** `describeApiError()` (`lib/api/errors.ts`) turns the
  error into a title, a description and a next action. A raw status code or
  backend message is never the only copy.
- **Server actions** funnel through `actionFailure()` / `unwrapResult()` so a
  failure is a toast or an inline alert, never a crash.
- **Render safety.** The `(dashboard)` group has a route loading skeleton and an
  error boundary; list and search views have empty states.
- **No request body, query string, header, email address, token or secret is
  logged.** The backend owns request ids and structured logging; the BFF
  forwards the token but does not log it.

---

## 10. Runtime assumptions

- **Single BFF instance for the throttle.** `lib/auth/throttle.ts` keeps failed
  attempts in process memory; limits are per instance. Move to a shared store
  when the app scales horizontally (the file records this as a `shortcut:`).
- **Trusted client IP.** `clientIp()` prefers `TRUSTED_IP_HEADER` (for example
  `cf-connecting-ip`) and otherwise takes the **right-most**
  `X-Forwarded-For` entry (`lib/auth/route-helpers.ts:53-73`). Set the header
  your platform actually controls.
- **Same-origin posts need `APP_BASE_URL`.** `sameOrigin()` fails closed when
  the variable or the `Origin` header is missing
  (`lib/auth/route-helpers.ts:33-51`).
- **Media needs Storage.** Uploads request a signed URL from FastAPI, `PUT` the
  bytes to Storage, then complete the record. Public uploads require alt text.
- **Headers** are set in `next.config.ts`: `X-Frame-Options: DENY`, `nosniff`,
  referrer policy, Permissions-Policy, HSTS in production, and a
  **report-only** CSP. The inline theme script is why the CSP is not enforced
  yet (`next.config.ts:8-26`).
- **The backend must be reachable.** There is no offline mode; a FastAPI outage
  surfaces as `503` copy on every screen.

---

## 11. Testing boundaries

The suite mirrors the source tree under `tests/`, with `e2e/` beside it. What
each tier proves is recorded in [`TEST_PLAN.md`](../reviews/TEST_PLAN.md).

| Tier | Runs | Covers |
|------|------|--------|
| `tests/security/` | Vitest | The BFF regressions A-1…A-13 (cookies, upload guards, throttles, CSRF, recovery, headers, action guards, cookie expiry, logout, media paths, CSV headers, session secret). |
| `tests/lib/`, `tests/components/`, `tests/features/`, `tests/config/`, `tests/app/` | Vitest + Testing Library | Logic, transport, route handlers, component behaviour and route wiring. |
| `e2e/` | Playwright | Five stub-backed journeys (auth, session, theme, pages, screens) against `e2e/stub-api.mjs` and local preview auth. No Supabase project and no backend required. |

The stub answers only the API calls a render needs and gives every collection an
empty page, so the end-to-end run proves routing, guards, layout and empty
states — not CRUD, which needs the real backend.

---

## 12. What is not here

- No public-site code. `Frontend/` is a placeholder.
- No browser Supabase client and no server-to-server service key.
- No background jobs. Revalidation, email and retention run in the backend.
- No rich-text editor beyond legal pages; the contract stores Markdown.
- No other BFF instances or a shared throttle store (see §10).
