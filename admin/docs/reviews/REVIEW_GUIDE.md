# Review guide — Leafclutch Admin

For anyone reviewing a change in `admin/`. It gives a fast orientation, what to
verify in each area, checklists you can paste into a pull request, and the traps
that make this codebase differ from older examples. Facts and rationale live in
[`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md), [`AUTH.md`](../auth/AUTH.md),
[`DESIGN.MD`](../design/DESIGN.MD) and [`CODE_MAP.md`](../architecture/CODE_MAP.md); this file is the
process on top of them.

The target is not "does it work?" alone. It is: does it hold at the trust
boundary, is it the smallest change that fully does the job, and does it match
the patterns around it?

---

## 1. Five-minute orientation

1. Read the diff. Note which layers it touches (`app/`, `lib/api`, `lib/actions`,
   `lib/auth`, `features/`, `config/`, components, tests).
2. Find the **entry point** and trace one request end to end:
   page or client → server action / route handler → `lib/api/*` →
   `lib/api/http.ts` → FastAPI.
3. Check the **guard** on every new entry point. The proxy does **not** cover
   `/api`; server actions are directly callable.
4. Check the **contract**: wire field names must match
   `Backend/docs/openapi.yaml`. Regenerate types with `npm run types:api` if the
   contract changed.
5. Check **tests** for new non-trivial logic, and run the commands in §6.

A change that only touches a screen or a field should still respect the two
rules: no browser secret, and the backend is the authority.

---

## 2. Reading order for a new reviewer

| Order | Document | Why |
|-------|----------|-----|
| 1 | [`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md) | System shape, DFDs, request paths, where guards go |
| 2 | [`AUTH.md`](../auth/AUTH.md) | Sign-in, cookies, route protection, reset, invites |
| 3 | [`CODE_MAP.md`](../architecture/CODE_MAP.md) | Folder structure and where to find X |
| 4 | [`DESIGN.MD`](../design/DESIGN.MD) | UI contract, states, accessibility |
| 5 | [`SECURITY_REVIEW.MD`](SECURITY_REVIEW.MD) | Known findings and their status |
| 6 | [`TEST_PLAN.md`](TEST_PLAN.md) | What the tests prove |
| 7 | `AGENTS.md` | Conventions and boundaries |
| 8 | [`adr/`](../adr/) | Why the structure is this way |

---

## 3. What to verify, by area

### 3.1 Architecture and boundaries

- The browser never receives a Supabase key, the API token or a role. No
  `NEXT_PUBLIC_` secret; no browser Supabase client.
- Only `lib/api/http.ts` calls FastAPI. A new resource is a module beside it,
  not a `fetch` in a component.
- Server Components by default; `"use client"` only at the interaction boundary.
- A new screen is an **index** (table or card grid) that links to a dedicated
  editor, not a rail-beside-form ([ADR 0007](../adr/0007-index-inspector-editor.md)).

### 3.2 Auth and session

- Every new page/action/handler re-checks the session. Hiding a control is not a
  permission.
- Admin-only work calls `requireRole("admin")` (or an explicit `role === "admin"`
  check in a handler).
- The signed cookie still carries only `{sub, aal, exp}`. No role, no token.
- State-changing POSTs use `sameOrigin()`. A missing `Origin` must fail closed.
- No Supabase token, password, TOTP secret, recovery code or email lands in a
  log, audit `summary` or a URL.
- Sign-in still ends at `aal2`; `aal1` never receives the admin cookie.

### 3.3 Transport and contract

- Request and response fields match `Backend/docs/openapi.yaml`. Snake_case on
  the wire, camelCase after mapping — do not invent a field.
- `lib/api/schema.d.ts` was regenerated if the contract changed.
- Errors go through `toApiError()` / `describeApiError()`; a raw status code is
  never the only copy.
- Writes are never retried. A cursor page appends, never replaces.
- `If-Match` / `expected_version_id` is present on draft writes (stale save is a
  `409`).

### 3.4 Data, state and caching

- Content state is **derived**, never stored (`lib/content-state.ts`,
  [ADR 0005](../adr/0005-derived-content-state.md)).
- Reads that depend on the session use `"use cache: private"`; shared data must
  not be cached as private, and private data must not be shared-cached.
- A write revalidates what it changed: `revalidateContent()` →
  `revalidatePath` **and** `updateTag`.
- New logic (a branch, a parser, money/security, a script) has a test. Trivial
  changes do not need one.

### 3.5 UI and accessibility

- Tokens and primitives, not raw hex, arbitrary radius or inline styles.
- Base UI primitives, never Radix and never a native `<select>`.
- One primary action; destructive is tinted red and named ("Delete project").
- States exist and are announced: empty, loading, error, disabled, pending,
  read-only. Errors use `role="alert"`.
- Keyboard, focus, labels, `aria-describedby`, reduced motion, 320 px reflow and
  dark mode are part of done, not polish.
- Copy is British English, sentence case, no exclamation marks.

### 3.6 Config, secrets and headers

- New environment values are server-only, read in `lib/auth/env.ts` or
  `next.config.ts`, and listed in `.env.example`.
- `BFF_SESSION_SECRET` stays ≥ 32 characters; a short value throws in every
  environment.
- Security headers stay in `next.config.ts`; the CSP stays report-only until the
  inline theme script gets a nonce.

### 3.7 Tests and proof

- `tests/` mirrors the source tree. Route handlers live under `tests/app/api/`.
- Security regressions A-1…A-13 keep their `tests/security/` cases.
- Playwright stays stub-backed and deterministic; it must not need Supabase or a
  live backend.
- A docs or contract change updates the matching document, not just the code.

---

## 4. Review checklists

**Architecture / security**

- [ ] No new browser secret; no `NEXT_PUBLIC_` key; no browser Supabase client.
- [ ] FastAPI is reached only through `lib/api/http.ts`.
- [ ] Each new page, action and handler has its own guard.
- [ ] Admin-only paths use `requireRole("admin")` or an explicit role check.
- [ ] State-changing POSTs use `sameOrigin()` and fail closed.
- [ ] The signed cookie carries only `{sub, aal, exp}`.
- [ ] No secrets, tokens, raw emails or bodies in logs, audit or URLs.

**Data / contract**

- [ ] Wire fields match `Backend/docs/openapi.yaml`; types regenerated.
- [ ] Draft writes carry `If-Match` / `expected_version_id`.
- [ ] Content state is derived, not stored.
- [ ] Session reads are `"use cache: private"`; writes revalidate path + tag.
- [ ] New non-trivial logic has a focused test.

**UI / accessibility**

- [ ] Tokens and primitives; no raw hex, arbitrary radius or inline style.
- [ ] Base UI, not Radix; no native `<select>`.
- [ ] One primary action; destructive is red and names the consequence.
- [ ] Empty, loading, error, disabled, pending and read-only states exist.
- [ ] Keyboard, focus, labels, announcements, reduced motion and reflow checked.
- [ ] Light and dark themes checked; copy is British English.

**Process**

- [ ] `typecheck`, `lint` and `format` are clean; tests pass.
- [ ] `AGENTS.md` updated if a new durable rule was stated.
- [ ] `docs/product/PHASES.MD` ticked if a roadmap item landed.
- [ ] No unrelated reformatting or files touched.

---

## 5. Where a finding goes

| Kind of finding | Where to record it |
|-----------------|--------------------|
| Admin security or correctness defect | [`SECURITY_REVIEW.MD`](SECURITY_REVIEW.MD) (next `A-`/`B-` id) |
| A change needed in `Backend/` or its database | [`BACKEND_KNOWN_ISSUES.MD`](BACKEND_KNOWN_ISSUES.MD) |
| A UI/design rule to change | [`DESIGN.MD`](../design/DESIGN.MD) §8 (owner approval) |
| A structural decision to overturn | A new ADR in [`adr/`](../adr/) that supersedes the old one |

Do not bury a structural disagreement in a code comment; record it as an ADR.

---

## 6. Commands

Run from `admin/`.

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # ESLint
npm run format:check     # Prettier, incl. Tailwind class order
npm run test             # Vitest (jsdom)
npm run e2e              # Playwright: stub API + next dev on :3100
npm run types:api        # regenerate lib/api/schema.d.ts from the contract
```

The security work is proven by `tests/security/`; the coverage and what each tier
proves are in [`TEST_PLAN.md`](TEST_PLAN.md). Neither `test` nor `e2e` is wired
into CI yet (defect A-15).

---

## 7. Traps — this is not the Next.js you remember

| Area | What bites |
|------|------------|
| Next.js 16 | APIs, conventions and file structure differ from older docs. Read `node_modules/next/dist/docs/` before using an unfamiliar API. |
| Base UI, not Radix | Radix-based shadcn snippets do **not** drop in. Check `@base-ui/react` first. |
| Zod 4 | `z.email()`, not `z.string().email()`. |
| TanStack Table 9 | v8 examples do not drop in. |
| Tiptap 3, Vitest 5 | Newer majors than most examples; verify against installed types. |
| Tailwind 4 | CSS-first; there is **no** `tailwind.config.*` and none is created. Tokens live in `app/globals.css`. |
| `"use cache: private"` | Forbids `connection()`; the cookie read is the dynamic marker. |
| Proxy scope | `proxy.ts` does not match `/api`; route handlers re-check. |
| Server actions | Directly callable; the UI guard does not protect them. |

Verify a library API against `node_modules` or the installed docs rather than
memory.

---

## 8. Out of scope for this app

- The public site (`Frontend/` is a placeholder).
- Backend business rules, the database and migrations.
- A browser Supabase client, a service-role key, background jobs.
- A chart library, drag-and-drop, bulk publish, or rich text outside legal pages
  are deliberate non-goals unless a new decision says otherwise.