# Admin Panel - Development Roadmap

This document outlines the planned development phases for the administrative panel. The goal is to build a maintainable, secure and scalable administration interface for managing the company's public website and its content.

The admin panel will be developed and deployed independently from the public website, communicating with the backend through REST APIs.

## Phase 1: Project Foundation

**Objective:** Establish a consistent application structure and development environment.

- [x] Initialize the Next.js application with TypeScript.
- [x] Configure Tailwind CSS.
- [x] Configure shadcn/ui.
- [x] Establish reusable design tokens and styling conventions.
- [x] Set up the application folder structure.
- [x] Add the environment variable template.
- [x] Establish the shared utilities, types and configuration structure.
- [x] Configure ESLint.
- [x] Configure code formatting.
- [x] Install the frontend package set (forms, validation, data fetching, tables, rich text, toasts).
- [x] Configure the testing toolchain (Vitest + Testing Library, Playwright). No specs yet by design.
- [x] Set up the API client and data-fetching architecture (server-only transport, TanStack Query provider and generated OpenAPI types).
- [x] Establish initial documentation and development guidelines.
- [x] Add the initial admin-panel placeholder page.

**Deliverable:** A functional application foundation ready for feature development.

## Phase 2: Authentication and Access Control

**Objective:** Establish secure administrative access and permission management.

- [x] Implement the login interface.
- [x] Integrate the BFF auth flow: Supabase password sign-in, TOTP to `aal2`, then `POST /auth/session` and `GET /auth/me`. Code complete; end-to-end verification needs the development Supabase project.
- [x] Build the BFF routes for `/auth/confirm`, `/admin/reset-password` and `/admin/accept-invite`, including invite validation and acceptance.
- [x] Handle session persistence and expiration: refresh the Supabase token in the proxy and enforce the 12-hour `idle_expires_at` boundary returned by `/auth/session` and `/auth/me`.
- [x] Implement protected application routes and require an `aal2` admin session; keep `aal1` users on the TOTP challenge.
- [x] Support role-based access control (RBAC) with the Admin/Editor matrix in `Backend/docs/api.md` §2.2; the sidebar and the admin-only pages filter on the role returned by `/auth/me`, and the backend remains the authority.
- [x] Handle `401 invalid_token`, `401 session_idle`, `403 mfa_required` and `403 forbidden`; other documented `409` codes land with the screen that can produce them, and failures do not disclose whether an entity exists.
- [x] Implement logout: clear both cookie sets and record `auth.sign_out` through `POST /auth/audit`.
- [x] Ensure permissions are enforced by the backend; hidden UI controls are not a permission.
- [x] Redact invite and recovery tokens from the URL, logs and analytics on the three BFF routes: the invite token moves into an HttpOnly cookie, recovery codes are exchanged server-side, and the token routes send `no-store` and `no-referrer`.
- [x] Harden the BFF per `docs/reviews/SECURITY_REVIEW.MD`: `HttpOnly`/`Secure` Supabase cookie options, fail-closed same-origin checks, trusted-hop client IPs, bounded sign-in/MFA/reset throttles, server-side PKCE recovery, security headers, role/`aal2` checks at every server action, signed-cookie expiry in route handlers, same-origin logout, UUID-guarded media paths, CSV filename sanitising and strict session-secret validation (A-1…A-13, with regressions in `tests/security/`).

**Deliverable:** A secure administrative authentication and access-control workflow. The BFF owns sign-in, TOTP, invite acceptance, password reset and its own HttpOnly session cookie; FastAPI accepts only a Bearer JWT for staff requests, with the secret-protected `/auth/audit` call as the sole BFF exception.

**Implementation notes:**

- Server environment: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `BFF_SHARED_SECRET`, `BFF_SESSION_SECRET` (at least 32 characters), `API_ORIGIN` and `APP_BASE_URL`. No Supabase value is prefixed `NEXT_PUBLIC_`; no browser Supabase client exists.
- The signed admin cookie carries only `{sub, aal, exp}`; the role and profile come from `GET /auth/me`. The Supabase tokens stay in the `@supabase/ssr` HttpOnly cookie set.
- `AUTH_PREVIEW=1` is a local-only escape hatch for a checkout without Supabase credentials. It is ignored in production and whenever Supabase is configured; it must not be used as evidence that real sign-in works.
- A new device enrols TOTP on first sign-in (`mfa.enroll` + challenge), and every later sign-in verifies an existing factor. An `aal1` session never receives the admin cookie.
- The failed-sign-in throttle is process-local and bounded (`lib/auth/throttle.ts`), keyed on a trusted IP hop via `TRUSTED_IP_HEADER` or the right-most `X-Forwarded-For` entry; move it to a shared store before running more than one BFF instance.

## Phase 3: Dashboard and Application Layout

**Objective:** Build the core administrative interface and navigation system.

- [x] Develop the responsive application shell.
- [x] Implement sidebar navigation.
- [x] Create the header and account menu.
- [x] Develop the dashboard overview.
- [x] Add relevant statistics and summary cards.
- [x] Implement activity and recent-update sections.
- [x] Establish reusable page layouts and navigation patterns.
- [x] Handle loading, empty and error states, including the contract's `401`, `403`, `409` and `503` responses. The dashboard group has a route loading skeleton and error boundary, search and list views have empty states, and `describeApiError` maps the documented statuses to staff copy. The 401/403 session paths still resolve through the proxy and `requireSessionUser`; 409/503 copy is ready for the screens when they start calling the API.
- [x] Replace the dashboard fixtures with a dashboard endpoint; `GET /admin/dashboard` now backs the screen through `lib/api/dashboard.ts` and `dashboard-map.ts`.

**Deliverable:** A functional dashboard with consistent navigation and reusable interface components.

## Phase 4: Website Content Management

**Objective:** Provide administrators with the ability to manage public website content.

Modules will be implemented according to the approved PRD.

- [x] Services management.
- [ ] Products and offerings management (the API has a placeholder-only `products` collection under D-3; there is no public route or admin screen yet).
- [x] Projects and portfolio management.
- [ ] Blog and article management (not in the Phase 1 contract).
- [ ] Careers and job application management (not in the Phase 1 contract).
- [x] Policies (legal pages) management; reports are not in the Phase 1 contract.
- [x] General website content and settings.
- [x] Media and asset management.

Common functionality where applicable:

- Create, view, update and delete records.
- Drag-to-reorder published collection order for services, service categories, projects, proof items, FAQs and products.
- Draft and published content states.
- Search, filtering and cursor pagination (`next_cursor`).
- Form validation.
- Content previews (`GET /admin/preview/{collection}/{id}`).
- Publishing and unpublishing workflows, including the approval gates for projects, proof, legal pages and products.
- Confirmation for destructive operations.

**Deliverable:** Functional content-management modules integrated with the backend.

## Phase 5: Enquiries and Operational Management

**Objective:** Enable administrators to manage incoming website interactions and operational data.

- [x] Enquiry management.
- [x] Enquiry status and categorization.
- [x] Detailed enquiry views.
- [x] Search and filtering.
- [ ] Job application review workflows (not in the Phase 1 contract).
- [x] Relevant status updates and administrative actions.

**Deliverable:** A centralized interface for managing website enquiries and operational workflows.

## Phase 6: Advanced Functionality

**Objective:** Improve the administrative experience and introduce additional capabilities where required.

- [ ] Rich text editing (legal body is Markdown; the contract does not require a rich-text editor).
- [ ] Advanced media handling: signed uploads, public/private visibility moves and `media_in_use` guards.
- [ ] SEO metadata management (`seo_defaults` on site settings and legal pages).
- [ ] Content preview workflows (`GET /admin/preview/{collection}/{id}`).
- [x] Audit logs for important administrative actions.
- [x] Global command search: `Ctrl`/`⌘` + `K` in the header opens a palette over every screen, page section and settings tab the signed-in role can open, then navigates there.
- [ ] Activity tracking.
- [ ] Bulk operations where appropriate.
- [ ] Additional reporting and analytics.
- [x] Content versioning: immutable versions, a read-only snapshot viewer, rollback and the approval gates in `Backend/docs/api.md`.

**Deliverable:** A more comprehensive administration platform with improved content workflows and operational visibility.

## Phase 7: Testing and Quality Assurance

**Objective:** Ensure application reliability, usability and maintainability.

- [x] Test critical application logic.
- [x] Add component and integration tests.
- [x] Implement end-to-end tests for important workflows.
- [x] Verify authentication and authorization flows.
- [x] Validate form submissions and API error handling.
- [ ] Test responsive layouts.
- [ ] Review accessibility.
- [ ] Identify and resolve performance issues.
- [x] Review application security and dependencies.

**Notes.** All four test tiers have landed: 630 unit and component tests under
`tests/`, plus 23 Playwright journeys against the stub API (`e2e/`), and CI
gates them (A-15). Responsive layouts still have no automated coverage, no axe
accessibility gate exists, and the open performance defects (B-2, B-7) and the
correctness defects in `docs/reviews/SECURITY_REVIEW.MD` §4 are tracked there.
The security review itself is done; its dependency follow-ups (A-14, A-16)
remain open.

**Deliverable:** A tested and stable application ready for production deployment.

## Phase 8: Deployment and Production Readiness

**Objective:** Prepare the admin panel for independent production deployment.

- [ ] Configure the BFF environment server-side: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `BFF_SHARED_SECRET` and `API_ORIGIN`. Never add a `NEXT_PUBLIC_` Supabase key.
- [ ] Register the exact Supabase redirect URLs for `/auth/confirm`, `/admin/reset-password` and `/admin/accept-invite`.
- [ ] Configure the admin subdomain and the production build and deployment workflow.
- [x] Configure security headers: HSTS in production, no framing, no MIME sniffing and a strict referrer policy (`next.config.ts`, with a report-only CSP until nonces exist).
- [ ] Configure HTTPS/TLS and the production edge.
- [ ] Verify cookie flags (`HttpOnly; Secure; SameSite=Lax; Path=/`, `__Host-` where practical) and that the admin session is issued only at `aal2`.
- [ ] Verify CORS: the browser never calls FastAPI; the BFF calls it server-to-server with a Bearer token.
- [ ] Configure error monitoring and uptime for the BFF and API.
- [ ] Move the BFF throttle to a shared store, configure edge rate limits, and keep token routes redacted from logs and analytics.
- [ ] Verify production authentication, API connectivity and the contract's error handling.
- [ ] Perform final smoke testing using the backend runbook in `Backend/docs/deployment.md` §10.
- [ ] Document deployment and maintenance procedures.

**Deliverable:** An independently deployed administrative application ready for production use.

## Backend contract alignment (1 Dec 2026)

The backend documents are authoritative. Read `Backend/docs/api.md` and `Backend/docs/openapi.yaml` before wiring a screen; `Backend/docs/deployment.md` is the BFF and operations handoff.

- **Docs single source.** The admin repo keeps no copies of the backend contract or runbook. `lib/api/schema.d.ts` is generated from `Backend/docs/openapi.yaml` and committed, so the app still builds without the backend checkout.
- **Checked against the code (1 Dec 2026).** The FastAPI routes, Pydantic models and enums were compared with the admin field registry, fixtures and generated types. Names, statuses and collections match; the remaining gaps are the integration items below, not wire-shape drift.

- **Auth is BFF-owned.** The admin app must not create a browser Supabase client or call Supabase directly. For auth, FastAPI exposes only invite validation/acceptance, `/auth/session`, `/auth/me` and `/auth/audit`; it has no login, MFA, logout, password-reset or CSRF endpoint. The BFF sets two HttpOnly cookies and issues the admin session only at `aal2`.
- **Admin API shape.** Content, media, enquiries, users, audit and preview routes require a Bearer JWT, `aal2` and the documented role. Lists use opaque cursor pagination with `next_cursor`; draft writes use `If-Match` or `expected_version_id`.
- **Approval gates.** Projects and proof items need an active, unexpired approval for the exact version. Legal pages need approval by a different Admin; products need `approved_for_uk`. Publishing without the gate returns `409 approval_required` or `409 approval_expired`.
- **Gaps for the admin app.** There is no dashboard aggregate endpoint, so the dashboard composes its figures from whole list reads. Products are placeholder-only under D-3; blog and careers are outside Phase 1. Still pending: previews (the `Frontend/` app is empty), and screen-level and end-to-end tests. Security regressions for A-1…A-13 live in `tests/security/`.

---

## Development Principles

The following principles will guide implementation throughout the project:

1. **Maintainability:** Prefer modular, reusable and understandable code over unnecessary abstraction.
2. **Type Safety:** Use TypeScript effectively and avoid unnecessary use of `any`.
3. **Security:** Treat authentication, authorization and input validation as essential requirements.
4. **Consistency:** Maintain consistent UI patterns, API interactions and coding conventions.
5. **Performance:** Avoid unnecessary requests, rendering and inefficient data handling.
6. **Accessibility:** Build interfaces that are usable with keyboards and assistive technologies.
7. **Testing:** Prioritize testing of critical business logic and administrative workflows.
8. **Documentation:** Keep technical documentation aligned with actual implementation.

## Notes

- The phases represent the planned development sequence, not fixed deadlines.
- Some phases may overlap depending on backend readiness and team coordination.
- Module scope and implementation priorities will follow the approved project requirements.
- Additional functionality will be introduced based on actual business needs rather than unnecessary complexity.

**Status (11 Dec 2026):** Phase 1 is complete. Phase 2's BFF authentication is built and now verified against a live Supabase project: password sign-in, first-time TOTP enrolment, `aal2` verification, `/auth/session` and `/auth/me`, the signed HttpOnly admin cookie, protected routes, role-aware navigation and admin-only page guards, invite acceptance, password reset, logout with `auth.sign_out`, and token redaction on the three callback routes. Phase 3's responsive shell, role-aware sidebar, header and account menu are built, with a route loading skeleton, an error boundary, empty states and contract-aware copy for `401`, `403`, `409` and `503`. Every screen now reads the API: the dashboard composes live counts, review queues and activity from the list endpoints, and sections, services, projects, proof, FAQs, legal pages, settings, media, enquiries, users and the audit log load real records and save through server actions. The collection screens submit for review, publish and unpublish, with the approval gate surfaced before publishing; the editor role sees no publish control. The header carries a `Ctrl`/`⌘` + `K` command search over pages, page sections, settings tabs and legal documents, filtered to the signed-in role's navigation. Products exist in the API as a placeholder-only collection under D-3; blog and careers are not in the Phase 1 contract. Enquiries, media and the audit log page with `next_cursor`; the dashboard still reads whole lists because it needs the totals. Still pending: previews (the `Frontend/` app is empty) and the dashboard
aggregate endpoint (Phase 3). All four test tiers have landed: 630 unit and
component tests under `tests/`, plus 23 end-to-end journeys against the stub
API, gated by CI (A-15). The security review's A-1…A-13 and A-15 are fixed and
covered by `tests/security/` (86 cases); A-14, A-16 and the remaining
correctness defects in `docs/reviews/SECURITY_REVIEW.MD` §4 (B-4 and B-12 have
since been fixed) stay open. The backend deployment and BFF handoff are documented in `Backend/docs/deployment.md`; nothing is deployed.
