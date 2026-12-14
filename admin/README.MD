# Leafclutch Admin

Content management for the Leafclutch UK website.

`admin/` is the staff-facing, form-first Next.js application that edits the
public site through a FastAPI contract. It is a separate application from the
public site and from the backend: staff sign in, find a field, change it and
publish. It deliberately does **not** mirror the public site's layout; the
public site renders the content, this app only edits it.

- **Framework:** Next.js 16 App Router, React 19, TypeScript strict.
- **Styling:** Tailwind CSS 4 (CSS-first, no config file), shadcn/ui on Base UI, Manrope.
- **Data:** a server-only transport in `lib/api/*`; TanStack Query on the client; generated OpenAPI types.
- **Auth:** a server-side BFF over Supabase Auth and FastAPI; the browser never receives a Supabase key or the API token.
- **Tests:** Vitest + Testing Library and Playwright; the plan and current coverage are in `docs/reviews/TEST_PLAN.md`.

The backend contract is authoritative for request and response shapes:
`Backend/docs/api.md` and `Backend/docs/openapi.yaml`. `lib/api/schema.d.ts` is
generated from the OpenAPI document with `npm run types:api`.

---

## Current state

| Area            | State                                                                                                                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages and forms | Built. Server Components read live data through `lib/api/*`; writes go through server actions.                                                                                                                                                                                                    |
| Auth / BFF      | Implemented: password sign-in, TOTP enrolment and `aal2` verification, signed admin cookie, reset, invites, role-aware navigation. Needs a configured Supabase project.                                                                                                                           |
| Preview mode    | `AUTH_PREVIEW=1` with no Supabase config lets a local checkout browse the panel with fixtures. Never active in production.                                                                                                                                                                        |
| Dashboard       | Composed from list endpoints (`lib/api/dashboard.ts`); it is not sample data. A single aggregate endpoint is proposed in `docs/reviews/BACKEND_KNOWN_ISSUES.MD` §3.                                                                                                                               |
| Media           | Upload, alt-text requirement, public/private visibility and signed URLs are wired through route handlers.                                                                                                                                                                                         |
| Tests           | Vitest + Testing Library cover the logic, transport, screens and shell; Playwright runs five stub-backed journeys in `e2e/`. CI (`.github/workflows/admin-ci.yml`) gates typecheck, lint, tests, build, e2e and a secret scan on `admin/**` changes; the dependency audit is advisory until A-14. |
| Deployment      | Nothing is deployed. Headers and cookie flags are configured; the CSP is report-only (**not yet enforcing**).                                                                                                                                                                                     |

Open defects and hardening items are listed in `docs/reviews/SECURITY_REVIEW.MD` (the
admin-only review) and `docs/reviews/BACKEND_KNOWN_ISSUES.MD` (backend work the admin
depends on).

---

## Getting started

```bash
cd admin
npm install
cp .env.example .env.local   # then fill in Supabase and API values
npm run dev                  # http://localhost:3000
```

Required for a real session: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
`API_ORIGIN`, `APP_BASE_URL`, and `BFF_SESSION_SECRET` (32+ characters) in
production. Without Supabase, set `AUTH_PREVIEW=1` to browse with fixtures.

### Scripts

| Command                                   | Purpose                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run dev`                             | Dev server on http://localhost:3000                                                       |
| `npm run build` / `npm start`             | Production build / serve                                                                  |
| `npm run typecheck`                       | `tsc --noEmit`                                                                            |
| `npm run lint` / `npm run lint:fix`       | ESLint                                                                                    |
| `npm run format` / `npm run format:check` | Prettier (Tailwind class sorting included)                                                |
| `npm run test` / `npm run test:watch`     | Vitest (jsdom)                                                                            |
| `npm run e2e` / `npm run e2e:ui`          | Playwright; starts the stub API in `e2e/` and `next dev` on :3100 with local preview auth |
| `npm run types:api`                       | Regenerate `lib/api/schema.d.ts` from `Backend/docs/openapi.yaml`                         |

---

## Repository layout

```
admin/
├─ app/                     routes and layouts
│  ├─ (dashboard)/          authenticated shell: dashboard, sections, services,
│  │                        projects, proof, faqs, media, legal, enquiries,
│  │                        approvals, settings, users, audit
│  ├─ admin/                accept-invite, reset-password (public)
│  ├─ api/                  route handlers: auth, media, export
│  ├─ auth/confirm/         email confirmation exchange
│  ├─ login/, no-access/    public screens
│  └─ layout.tsx            root providers
├─ components/              ui/, layout/, shared/, providers/
├─ config/                  navigation, search, field registry
├─ features/                domain screens and editors
├─ hooks/                   shared client hooks
├─ lib/
│  ├─ actions/              "use server" wrappers with guards
│  ├─ api/                  server-only transport and resource modules
│  ├─ auth/                 session cookie, Supabase client, guards, throttle
│  └─ types/                app-side types
├─ tests/                   Vitest suites: lib, features, components, config, app, security, support
├─ e2e/                     Playwright journeys
├─ proxy.ts                 middleware gate
└─ next.config.ts           security headers, caching flags
```

`Backend/` holds the FastAPI service and its contract; `Frontend/` is a
placeholder and does not contain the public site.

---

## Documentation

**Reading paths**

_New developer_

1. [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) — request paths, layers, where to add code.
2. [`docs/auth/AUTH.md`](docs/auth/AUTH.md) — sign-in, cookies, route protection, reset, invites.
3. [`docs/design/DESIGN.MD`](docs/design/DESIGN.MD) — tokens, components, patterns and accessibility rules.
4. `AGENTS.md` — conventions, stack quirks, commands.
5. [`docs/product/Leafclutch_UK_Website_PRD.md`](docs/product/Leafclutch_UK_Website_PRD.md) — product intent.

_Reviewer or maintainer_

1. [`docs/reviews/REVIEW_GUIDE.md`](docs/reviews/REVIEW_GUIDE.md) — how to review, checklists, traps and commands.
2. [`docs/architecture/CODE_MAP.md`](docs/architecture/CODE_MAP.md) — folder structure and where to look for X.
3. [`docs/reviews/SECURITY_REVIEW.MD`](docs/reviews/SECURITY_REVIEW.MD) — findings, controls already correct, fix order.
4. [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) §7 — where each guard belongs.
5. [`docs/adr/`](docs/adr/) — the decisions behind the design.
6. [`docs/product/PHASES.MD`](docs/product/PHASES.MD) — roadmap and status.

_Product / delivery_

1. [`docs/product/Leafclutch_UK_Website_PRD.md`](docs/product/Leafclutch_UK_Website_PRD.md) — requirements.
2. [`docs/product/PHASES.MD`](docs/product/PHASES.MD) — phases and current status.

**Groups**

The documents are grouped by concern under `docs/`:

| Folder               | Holds                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `docs/architecture/` | `ARCHITECTURE.md`, `CODE_MAP.md`                                                                      |
| `docs/auth/`         | `AUTH.md`                                                                                             |
| `docs/design/`       | `DESIGN.MD`                                                                                           |
| `docs/reviews/`      | `SECURITY_REVIEW.MD`, `BACKEND_KNOWN_ISSUES.MD`, `TEST_PLAN.md`, `REVIEW_GUIDE.md`, `PRE_PR_AUDIT.MD` |
| `docs/product/`      | `Leafclutch_UK_Website_PRD.md`, `PHASES.MD`                                                           |
| `docs/adr/`          | Architecture decision records                                                                         |

**Document map**

| File                                                                                     | What it is                                                                  | Status    |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------- |
| [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md)                 | BFF design, data flow diagrams, request paths, layers, runtime assumptions  | Current   |
| [`docs/architecture/CODE_MAP.md`](docs/architecture/CODE_MAP.md)                         | Folder structure, directory responsibilities and where to find X            | Living    |
| [`docs/reviews/REVIEW_GUIDE.md`](docs/reviews/REVIEW_GUIDE.md)                           | Reviewer orientation, per-area checks, checklists, traps and commands       | Living    |
| [`docs/reviews/PRE_PR_AUDIT.MD`](docs/reviews/PRE_PR_AUDIT.MD)                           | Pre-PR audit of bugs, risks and bad practices                               | Current   |
| [`docs/auth/AUTH.md`](docs/auth/AUTH.md)                                                 | Auth flows, cookies, guards, reset, invites, preview                        | Current   |
| [`docs/design/DESIGN.MD`](docs/design/DESIGN.MD)                                         | Design tokens, components, patterns, accessibility and governance           | Current   |
| [`docs/reviews/SECURITY_REVIEW.MD`](docs/reviews/SECURITY_REVIEW.MD)                     | Admin-only security and correctness review, with remediation status         | Current   |
| [`docs/reviews/BACKEND_KNOWN_ISSUES.MD`](docs/reviews/BACKEND_KNOWN_ISSUES.MD)           | Backend bugs and follow-ups, index gaps and the dashboard endpoint contract | Current   |
| [`docs/adr/`](docs/adr/)                                                                 | Architecture decision records for `admin/`                                  | Living    |
| [`docs/product/PHASES.MD`](docs/product/PHASES.MD)                                       | Roadmap and phase status                                                    | Living    |
| [`docs/reviews/TEST_PLAN.md`](docs/reviews/TEST_PLAN.md)                                 | The test plan and what each tier proves                                     | Current   |
| [`docs/product/Leafclutch_UK_Website_PRD.md`](docs/product/Leafclutch_UK_Website_PRD.md) | Product requirements                                                        | Reference |
| `AGENTS.md`                                                                              | Source of truth for how work is done in this app                            | Current   |

For contract decisions use `Backend/docs/api.md` and
`Backend/docs/openapi.yaml`; regenerate `lib/api/schema.d.ts` with
`npm run types:api`.

---

## Conventions

`AGENTS.md` is the source of truth for how work is done: feature-first layout,
Server Components by default, registry-driven forms, Base UI (not Radix), and
the installed versions of Next, React, Zod, TanStack and Tiptap (which differ
from most examples online). Read it before changing code.
