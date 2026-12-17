# Code map — folder structure and where things live

A navigable map of `admin/` for reviewers. It answers "what is this folder for?"
and "where do I look for X?". The design rationale is in
[`ARCHITECTURE.md`](ARCHITECTURE.md); the review process is in
[`REVIEW_GUIDE.md`](../reviews/REVIEW_GUIDE.md). Counts are approximate and drift; treat the
tree as the source of truth.

The repo root holds three deliverables:

| Path | What it is |
|------|------------|
| `admin/` | This app — the staff CMS. |
| `Backend/` | The FastAPI service and its contract (`Backend/docs/openapi.yaml`). |
| `Frontend/` | The public site — a placeholder; it does not contain the site yet. |

---

## 1. Top-level tree

```
admin/
├─ app/                     Next.js routes, layouts and route handlers
│  ├─ (dashboard)/          authenticated shell — one folder per screen
│  ├─ admin/                public: accept-invite, reset-password
│  ├─ api/                  route handlers: auth, media, CSV export
│  ├─ auth/confirm/         email confirmation exchange
│  ├─ login/, no-access/    public screens
│  ├─ layout.tsx            root providers, fonts, theme
│  ├─ globals.css           Tailwind 4 tokens, themes, shadows, motion
│  └─ error.tsx, not-found.tsx
├─ components/
│  ├─ ui/                   shadcn-on-Base-UI primitives (owned by the repo)
│  ├─ shared/               composed patterns (cards, tables, dialogs, state)
│  ├─ layout/               shell: sidebar, topbar, search, keyboard, user menu
│  ├─ providers/            client context: query, session, pickers, toast
│  └─ icons/                dashboard illustration assets
├─ config/                  navigation, search index, field registry
├─ features/                domain screens and editors, feature-first
├─ hooks/                   shared client hooks
├─ lib/
│  ├─ actions/              "use server" wrappers with guards
│  ├─ api/                  server-only transport + one module per resource
│  ├─ auth/                 session cookie, Supabase client, guards, throttle
│  ├─ types/                app-side types
│  └─ *.ts                  content-state, forms, time, tone, utils
├─ tests/                   Vitest suites, mirroring the source tree
├─ e2e/                     Playwright journeys + stub API
├─ docs/                    architecture/, auth/, design/, reviews/, product/, adr/
├─ proxy.ts                 middleware gate (runs on pages, not /api)
├─ next.config.ts           security headers, caching flags
├─ package.json             scripts and pinned dependency versions
├─ tsconfig.json            strict TS, `@/*` alias
├─ vitest.config.mts        Vitest config (jsdom)
├─ playwright.config.ts     Playwright config (chromium)
├─ AGENTS.md                conventions and boundaries (read before editing)
└─ README.MD                entry point and document map
```

---

## 2. `app/` — routes and handlers

### 2.1 Authenticated shell — `app/(dashboard)/`

| Route | File | What it renders |
|-------|------|-----------------|
| `/` | `page.tsx` | Dashboard: pipeline, review queue, approvals, enquiries, activity |
| `/sections` | `sections/page.tsx` | Page sections editor (fixed keys) |
| `/services` | `services/page.tsx` | Services index; `/services/[id]` is the editor |
| `/projects` | `projects/page.tsx` | Projects index; `/projects/[id]` is the editor |
| `/proof` | `proof/page.tsx` | Proof items (figure, testimonial, logo) |
| `/faqs` | `faqs/page.tsx` | FAQ index |
| `/legal` | `legal/page.tsx` | Legal pages |
| `/media` | `media/page.tsx` | Media library |
| `/enquiries` | `enquiries/page.tsx` | Enquiries inbox |
| `/approvals` | `approvals/page.tsx` | Client approvals and evidence |
| `/settings` | `settings/page.tsx` | Site settings, tabbed |
| `/users` | `users/page.tsx` | Staff and invites |
| `/audit` | `audit/page.tsx` | Audit log |
| shell | `layout.tsx`, `loading.tsx`, `error.tsx` | Providers, nav seed, skeleton, error boundary |

Each screen usually has a sibling `loading.tsx`. Pages are Server Components;
only the interactive screens are client components.

### 2.2 Public screens

| Route | File |
|-------|------|
| `/login` | `login/page.tsx` |
| `/no-access` | `no-access/page.tsx` |
| `/admin/accept-invite` | `admin/accept-invite/page.tsx` |
| `/admin/reset-password` | `admin/reset-password/page.tsx` |
| `/auth/confirm` | `auth/confirm/route.ts` (exchanges the Supabase code) |

### 2.3 Route handlers — `app/api/`

| Endpoint | File | Purpose |
|----------|------|---------|
| `POST /api/auth/sign-in` | `auth/sign-in/route.ts` | Password sign-in, then `mfa`/`enrol`/`done` step |
| `POST /api/auth/mfa/enrol` | `auth/mfa/enrol/route.ts` | First-time TOTP enrolment (QR + secret) |
| `POST /api/auth/mfa/verify` | `auth/mfa/verify/route.ts` | Verify the TOTP code |
| `POST /api/auth/accept-invite` | `auth/accept-invite/route.ts` | Accept an invite, then sign in |
| `POST /api/auth/reset-password/request` | `auth/reset-password/request/route.ts` | Send the recovery email (always `ok`) |
| `POST /api/auth/reset-password/complete` | `auth/reset-password/complete/route.ts` | Set the new password |
| `GET /api/auth/recovery/session` | `auth/recovery/session/route.ts` | Validate the recovery session |
| `POST /api/auth/session-error` | `auth/session-error/route.ts` | Clear cookies and redirect with a reason |
| `POST /api/auth/sign-out` | `auth/sign-out/route.ts` | Sign out, audit, clear cookies |
| `POST /api/auth/preview` | `auth/preview/route.ts` | Local-only fixture session (gated) |
| `POST /api/admin/media/upload` | `admin/media/upload/route.ts` | Upload ≤10 MB, alt-text rule |
| `GET /api/admin/media/[id]/file` | `admin/media/[id]/file/route.ts` | Short-lived signed URL redirect |
| `GET /api/admin/enquiries/export` | `admin/enquiries/export/route.ts` | Admin-only CSV export |

Route handlers sit **outside** the proxy matcher, so each re-checks the session
itself ([`ARCHITECTURE.md`](ARCHITECTURE.md) §3, §7).

---

## 3. `lib/` — transport, actions, auth

### 3.1 `lib/api/` — server-only transport and resources

| File | Responsibility |
|------|----------------|
| `http.ts` | The **only** FastAPI client: `/api/v1` prefix, bearer token, 30 s timeout, error mapping, no write retries |
| `server.ts` | `authedRequest()` / `authedRequestText()` and cursor paging (`PAGE_SIZE`, `fetchPage`, `listAllPages`) on top of `http.ts` |
| `content.ts` | Content list/detail/read/write, `toRecord`, `loadCollection`, `readContent` |
| `dashboard.ts` | `loadDashboard()` reads the aggregate summary from `GET /admin/dashboard` |
| `dashboard-map.ts` | `toDashboardData()` maps the wire summary (snake_case, API paths) onto the screen's shapes |
| `media.ts`, `enquiries.ts`, `approvals.ts`, `audit.ts`, `users.ts`, `pickers.ts` | One module per resource |
| `errors.ts` | `toApiError`, `describeApiError`, `isApiErrorPayload` |
| `query-keys.ts` | Stable TanStack Query keys |
| `schema.d.ts` | Generated from `Backend/docs/openapi.yaml` (`npm run types:api`) |
| `types.ts` | Wire/domain types re-exported for the API layer |

### 3.2 `lib/actions/` — `"use server"` writes

| File | Domain |
|------|--------|
| `content.ts` | Content draft/publish/unpublish/rollback |
| `media.ts` | Media patch and delete |
| `enquiries.ts` | Enquiry status, notes, delete |
| `users.ts` | Staff role/disable, invites |
| `approvals.ts` | Record/revoke approvals |
| `audit.ts` | Audit reads |
| `pickers.ts` | Picker record reads |
| `result.ts` | `actionFailure` / `unwrapResult` shared result type |

Every action re-checks the session or role itself and revalidates after a write.

### 3.3 `lib/auth/` — session and guards

| File | Responsibility |
|------|----------------|
| `session-cookie.ts` | Sign/verify the `{sub, aal, exp}` cookie, options, expiry |
| `server.ts` | `requireSessionUser()`, `requireRole()`, `GET /auth/me`, cookie finalise |
| `supabase/server.ts`, `supabase/cookie-options.ts` | Server Supabase client and the shared HttpOnly cookie flags |
| `route-helpers.ts` | `sameOrigin()`, `clientIp()`, `assuranceStep()`, TOTP, `finaliseSession()` |
| `throttle.ts` | In-process failed-attempt throttle (per instance) |
| `audit.ts` | Auth audit via `POST /auth/audit` (hashed email) |
| `env.ts` | Config reads and the preview gate |
| `safe-next.ts` | Post-login redirect allow-list |
| `session.ts` | `SessionUser` shape, `toSessionUser()`, `roleLabel()`, initials |

### 3.4 `lib/` root

| File | Responsibility |
|------|----------------|
| `content-state.ts` | Derive `draft` / `in_review` / `published` / `unpublished_changes` |
| `forms.ts` | Dotted-path get/set, coercions, `cloneValues`, `isSameValues` |
| `time.ts` | Europe/London date and duration helpers |
| `tone.ts` | Six-tone semantic system (text, soft badge, chip, wash) |
| `utils.ts` | `cn()` and small shared utilities |
| `types/*` | `api`, `content`, `fields`, `forms`, `pickers` |

---

## 4. `features/` — domain screens

| Folder | Files | Screen |
|--------|-------|--------|
| `content/` | `collection-screen`, `field-renderer`, `field-group-form`, `field-frame`, `version-list`, `record-picker-dialog`, `source-link`, and the field controls (`string-list`, `record-list`, `section-items`, `media`, `action-link`, `record-picker`, `working-hours`), `sections-editor`, `media-screen` | The shared form engine and content screens |
| `dashboard/` | `content-pipeline`, `review-queue`, `section-summary`, `enquiry-summary`, `staff-summary`, `activity-stats`, `meter`, `bento-tile` | Dashboard tiles and charts |
| `services/` | `services-screen`, `service-editor`, `manage-categories`, `group-services.ts` | Services and categories |
| `projects/` | `projects-screen`, `project-editor`, `category-options.ts` | Projects |
| `proof/` | `proof-screen` | Proof items |
| `faqs/` | `faqs-screen`, `group-faqs.ts` | FAQs |
| `policies/` | `legal-screen` | Legal pages |
| `enquiries/` | `enquiries-screen` | Enquiries inbox |
| `approvals/` | `approvals-screen`, `approval-dialog`, `approval-state.ts` | Approvals |
| `settings/` | `settings-screen` | Site settings |
| `auth/` | `sign-in-screen`, `mfa-form`, `otp-input`, `accept-invite-screen`, `reset-password-screen`, `users-screen`, `audit-screen`, `invite-notice` | Auth screens and staff/audit screens |

Domain logic lives beside its screen (for example `approval-state.ts`,
`group-faqs.ts`, `category-options.ts`) so the tests can import it directly.

---

## 5. `components/` — primitives, patterns and shell

| Folder | Responsibility | Examples |
|--------|----------------|----------|
| `ui/` | shadcn-on-Base-UI primitives owned by the repo | `button`, `input`, `select`, `dialog`, `sheet`, `table`, `sidebar`, `calendar` |
| `shared/` | Composed cross-feature patterns | `record-card`, `data-table`, `confirm-dialog`, `status-badge`, `filter-pill`, `view-tabs`, `expiry-meter`, `empty-state`, `error-state`, `date-picker`, `route-error` |
| `layout/` | The authenticated shell | `app-sidebar`, `app-topbar`, `command-search`, `keyboard-shortcuts`, `user-menu`, `london-clock` |
| `providers/` | Client context | `app-providers`, `session-provider`, `picker-records-provider`, `toast-provider` |
| `icons/` | Dashboard illustration assets | dashboard tiles, placeholders |

A new shared pattern belongs here first, not inside one feature.

---

## 6. `config/` — navigation and the field registry

| File | Responsibility |
|------|----------------|
| `navigation.ts` | Role-filtered menu (`navForRole`) |
| `search.ts` | Command-search index, filtered by role |
| `content-kinds.ts` | Collection kind metadata |
| `sections.ts`, `section-fields.ts` | Page-section definitions and fields |
| `service-fields.ts`, `project-fields.ts`, `proof-fields.ts`, `faq-fields.ts`, `legal-fields.ts`, `settings-fields.ts`, `media-fields.ts`, `user-fields.ts`, `shared-fields.ts` | The field registry that drives every form |

Adding a field is a change here, not a new component.

---

## 7. `hooks/` and root files

| Path | Responsibility |
|------|----------------|
| `hooks/use-action-toast.ts` | Toast wiring for server-action results |
| `hooks/use-in-review-edit.ts` | Editing a record that is in review |
| `hooks/use-media-query.ts`, `use-mobile.ts` | Responsive behaviour |
| `hooks/use-reduced-motion.ts` | Reduced-motion check |
| `proxy.ts` | Middleware: public-path allowlist, cookie check, Supabase refresh, code exchange, invite cookie |
| `next.config.ts` | Security headers, `cacheComponents`, `partialPrefetching` |
| `package.json` | Scripts and pinned versions (read the versions; they differ from examples online) |
| `AGENTS.md` | Conventions, stack quirks, boundaries |

---

## 8. Tests — `tests/` and `e2e/`

The suite mirrors the source tree. `/` counts are for orientation; the test plan
and current counts are in [`TEST_PLAN.md`](../reviews/TEST_PLAN.md).

```
tests/
├─ security/       A-1…A-13 regressions (cookies, uploads, throttles, CSRF, …)
├─ lib/            mirrors lib/ — api, actions, auth, content-state, forms, time
├─ features/       mirrors features/ — content, auth, dashboard, …
├─ components/     mirrors components/ — shared, layout
├─ config/         navigation and search
├─ app/api/        route handlers
├─ stubs/          Vite stub for Next's `server-only`
└─ setup.ts        Testing Library setup (includes a matchMedia shim)

e2e/
├─ auth.spec.ts, session.spec.ts, theme.spec.ts, pages.spec.ts, screens.spec.ts
└─ stub-api.mjs    stand-in FastAPI contract for the journeys
```

---

## 9. Where to find… (reviewer's index)

| I need to… | Look at |
|------------|---------|
| Trace a page request | `app/(dashboard)/*/page.tsx` → `lib/api/*` → `lib/api/http.ts` → FastAPI |
| Find every FastAPI call | `lib/api/http.ts` is the only client; resource wrappers in `lib/api/*` |
| Find every guard | `proxy.ts`, `lib/auth/server.ts`, `lib/actions/*`, `app/api/**/route.ts` |
| See the auth flow | [`AUTH.md`](../auth/AUTH.md), `app/api/auth/*`, `lib/auth/*` |
| Add a form field | `config/*-fields.ts`, then `features/content/field-renderer.tsx` |
| Add a screen | `app/(dashboard)/<screen>/page.tsx` + `features/<domain>/` + `config/navigation.ts` |
| Change design tokens | `app/globals.css`, then [`DESIGN.MD`](../design/DESIGN.MD) §2 |
| Understand content state | `lib/content-state.ts` ([ADR 0005](../adr/0005-derived-content-state.md)) |
| Find the contract | `Backend/docs/openapi.yaml`; regenerate with `npm run types:api` |
| See what is known-broken | [`SECURITY_REVIEW.MD`](../reviews/SECURITY_REVIEW.MD), [`BACKEND_KNOWN_ISSUES.MD`](../reviews/BACKEND_KNOWN_ISSUES.MD) |
| Know what the tests prove | [`TEST_PLAN.md`](../reviews/TEST_PLAN.md) |

---

## 10. Conventions in one line

Feature-first (`features/<domain>/`), Server Components by default, registry-driven
forms, Base UI primitives, `@/*` imports, kebab-case files, British English copy.
`AGENTS.md` is authoritative.