# Admin Panel - Test Plan

Status as of 14 December 2026. This document lists the tests the admin panel needs, what each one
proves and why it is worth writing. It is the record for the work; the suites themselves live under
`tests/`.

## Current coverage

Vitest (jsdom) plus Testing Library runs the unit and component suites; Playwright runs the end-to-end
journeys. The test toolchain is installed in full; `e2e/` (Next's `testDir` is `./e2e`) holds five
stub-backed journeys.

| Suite | Files | Tests |
| --- | --- | --- |
| `tests/security/` (A-1…A-13 regressions) | 13 | 86 |
| `tests/lib/` (logic and transport) | 20 | - |
| `tests/features/` (component behaviour) | 38 | - |
| `tests/components/` (shared UI) | 9 | - |
| `tests/config/` (navigation and search) | 2 | - |
| `tests/app/` (route handlers) | 6 | - |
| `e2e/` (journeys) | 5 | 23 |

658 unit and component tests pass, plus 23 end-to-end journeys against the stub API.

`npm test` runs everything under `tests/`; `npm run e2e` runs Playwright. Both are wired into CI by
`.github/workflows/admin-ci.yml` (A-15), alongside typecheck, lint, build and a full-history
gitleaks scan.

## Folder structure

Tests mirror the source tree so the suite for a module sits at the same relative path.

```
tests/
├── setup.ts                    shared Testing Library setup and cleanup
├── stubs/server-only.ts        Vite stub for Next's server-only marker
├── support/                    shared fixtures and the query-client render helper
├── security/                   A-1…A-13 regression suites (existing)
├── lib/                        mirrors lib/
│   ├── api/
│   ├── actions/
│   └── auth/
├── features/                   mirrors features/
└── app/                        mirrors app/ — route handlers
e2e/                            Playwright journeys, beside the config
```

Conventions: `*.test.ts` next to no source file, imports through the `@/` alias, no new dependencies,
`vi.mock` only at a real seam (network, session, clock).

## Tier 1 - pure logic, no mocks (landed)

Highest value per line: deterministic, fast and they guard the rules that are easy to get subtly wrong.

| Suite | What it proves | Why it matters |
| --- | --- | --- |
| `tests/lib/content-state.test.ts` | `contentState()` for all four branches, `contentStateLabel`, `CONTENT_STATE_TONES` | Published and unpublished-changes are derived from the version pointers, not stored; a wrong branch mislabels every record |
| `tests/lib/time.test.ts` | `formatDate`/`formatDateTime`/`formatUpdated` fallbacks, `daysLeft`, `addMonths` clamping, `monthsBetween`, `timeOptions` off-grid | Europe/London, DST and month-end are classic silent bugs; approval expiry reads from here |
| `tests/lib/forms.test.ts` | `getFieldValue`/`setFieldValue` dotted paths, `as*` coercions, `cloneValues`, `isSameValues` | Every field name is a path; a wrong write corrupts a nested payload |
| `tests/lib/api/server.test.ts` | `listAllPages` cursor paging, `fetchPage` query building, `authedRequest` bearer header and missing-token failure | Shared by every collection screen |
| `tests/lib/api/content.test.ts` | `toRecord` mapping, `contentValues` draft-then-published fallback, `loadCollection` hydration | Wire-to-domain mapping decides what the editor edits |
| `tests/lib/api/dashboard-map.test.ts` | `toDashboardData` mapping: section ids and hrefs, approval links, null role-gated blocks, and activity times | The dashboard's one wire read decides every tile it renders |
| `tests/lib/api/errors.test.ts` | `toApiError` status and payload mapping, `isApiErrorPayload`, `apiErrorActionLabel`, `describeApiError` | Error copy goes straight to staff |
| `tests/lib/api/query-keys.test.ts` | key shapes are stable and filter-sensitive | A wrong key serves stale cache across screens |
| `tests/lib/actions/result.test.ts` | `actionFailure` and `unwrapResult` | Every server action funnels through them |
| `tests/features/approvals/approval-state.test.ts` | `currentApproval` selection, `targetState` | Decides which approvals need a decision |
| `tests/features/projects/category-options.test.ts` | `categoryOptions`, `categoryLabel` | Project category pickers read from here |

## Tier 2 - transport and route handlers, `fetch` mocked (landed)

| Suite | What it proves |
| --- | --- |
| `tests/lib/api/http.test.ts` | Missing `API_ORIGIN` fails as `configuration_error`; timeout maps to `request_timeout`; network failure; non-OK response becomes `ApiError` with request id; `204` returns `undefined`; `apiRequestText` exposes content type and disposition |
| `tests/lib/api/resources.test.ts` | Every media and user wrapper builds the documented path and verb, and the audit helpers forward only the filters that are set |
| `tests/lib/api/enquiries.test.ts` | Page hydration, every read and write path, export query building, and the CSV filename extraction and sanitising |
| `tests/lib/api/approvals.test.ts` | Approval writes, draft-only targets, per-kind titles and metadata trimming |
| `tests/lib/api/pickers.test.ts` | Picker grouping, kind splitting and the live-public-media filter |
| `tests/app/api/auth/sign-in.test.ts` | The success branches (cookie set only at `aal2`, MFA and enrolment steps), credential failures and the session-exchange failure |
| `tests/app/api/auth/mfa.test.ts` | Code verification, the unverified-factor fallback, enrolment and QR normalisation |
| `tests/app/api/auth/sign-out.test.ts` | Audit entry, cookie clearing, and the local-preview path |
| `tests/app/api/auth/accept-invite.test.ts` | Token handling, invalid and expired invitations, and the follow-up sign-in |
| `tests/app/api/auth/reset-password.test.ts` | The recovery email, the always-equal answer, and the spent-link versus retryable-failure split |
| `tests/app/api/admin/enquiries-export.test.ts` | Admin-only access, filter passthrough, CSV headers and the failure envelope |

Writing these found one defect: `lib/api/http.ts` swallowed its own `configuration_error` into
`network_error`, so a missing `API_ORIGIN` reported as a connection problem. Fixed in place.

## Tier 3 - component behaviour, Testing Library (landed)

Component tests cover behaviour, not markup. The field registry is the contract, so it is tested
first; screens over ~1000 lines get a smoke test rather than a brittle full render.

| Suite | What it proves |
| --- | --- |
| `tests/features/content/field-renderer.test.tsx` | Every control in the registry renders and is wired: label association, help and counter ids, value coercion, `onChange` shape, the read-only, note, fixed, media-list and block-list states, and the props each composite child receives |
| `tests/features/content/field-group-form.test.tsx` | Group headings, dotted-path reads and writes, and the added, removed and changed tints against a previous version |
| `tests/features/content/string-list-field.test.tsx` | Add, edit and remove rows, with the minimum and maximum rules |
| `tests/features/content/working-hours-field.test.tsx` | Seven fixed rows, the weekend defaults, one day edited at a time, and disabled pickers on a closed day |
| `tests/features/content/record-list-field.test.tsx` | Row titles, per-row prefixes, nested defaults, add, remove and reorder limits |
| `tests/features/content/section-items-field.test.tsx` | Selected order, removal, reordering, the record dialog, and the no-records state |
| `tests/features/content/record-picker-dialog.test.tsx` | Search by title and meta, group pills and counts, single versus multiple selection, the limit, and the empty state |
| `tests/features/content/action-link-field.test.tsx` | Adding and removing the optional link, editing label and target without dropping the other, and the no-button state |
| `tests/features/content/media-field.test.tsx` | Empty versus chosen file, removing the selection, picking through the dialog, and the media-screen link |
| `tests/features/content/record-picker-field.test.tsx` | The trigger label, the chosen record, an unknown id, an empty record set, and the owning-screen link |
| `tests/features/content/version-list.test.tsx` | Loading, error and empty states, the Live marker, and restore offered only for versions older than the live one |
| `tests/features/auth/otp-input.test.tsx` | Digit entry, paste, backspace, arrow navigation, completion and the disabled and invalid states |
| `tests/features/auth/mfa-form.test.tsx` | Enrolment versus verification copy, the QR and manual key, completion submit, busy lock and the error alert |
| `tests/features/auth/sign-in-screen.test.tsx` | The reason banner, client validation, credential, MFA and enrolment steps, the reset request, the preview entry, the safe `next` target and the unconfigured state |
| `tests/features/auth/users-screen.test.tsx` | The staff and invite views, the You marker, search and clear, the invite dialog, and the resulting invitation |
| `tests/config/navigation.test.ts` | Role filtering, exact versus prefix matching, and detail routes resolving to their index |
| `tests/config/search.test.ts` | One entry per navigable page, valid child targets, and Admin-only screens hidden from an Editor |
| `tests/components/shared/*.test.tsx` | Avatars, expiry buckets, status labels, page and empty headers, alerts, cards, search, detail blocks, tabs, pills, confirm dialog and date picker |
| `tests/features/dashboard/*.test.tsx` | The meter, the pipeline percentages and states, the review queue filters and empty states, the tiles, and the four summary tiles (enquiries, sections, activity and staff) |
| `tests/features/content/collection-screen.test.tsx` | The empty collection, create through the action, the editor header and state, the revision footer, saving a draft and the unsaved marker |
| `tests/features/content/media-screen.test.tsx` | File cards with size, dimensions and visibility, the missing-alt warning, the empty library, selection and bulk delete, and saving alt text from the inspector |
| `tests/features/enquiries/enquiries-screen.test.tsx` | The three status columns, the empty inbox, the CSV export link, paging, one enquiry's message and details, an internal note and the delete confirmation |
| `tests/features/approvals/approvals-screen.test.tsx` | The queue, Admin-only recording, the state filters, the empty queue and revoking after confirmation |
| `tests/features/auth/audit-screen.test.tsx` | Entry counts, the table, the system actor, the empty log, one entry's changes and paging |
| `tests/features/settings/settings-screen.test.tsx` | The tabbed settings screen, its revision footer and saving a section draft |
| `tests/features/auth/reset-password-screen.test.tsx` | The session check, a spent link, the password rules, the request flow and the unconfigured state |
| `tests/features/auth/accept-invite-screen.test.tsx` | The greeting, the password rules, acceptance, MFA and enrolment, and the route's error copy |
| `tests/components/layout/*.test.tsx` | The account menu and sign-out, and role-filtered sidebar navigation |

Still deferred, each needing a larger mocked surface than the behaviour justifies yet:
`sections-editor`, `approval-dialog`, `app-topbar` and `command-search`. Tier 4 exercises their
routes end to end.

`tests/setup.ts` gained a `matchMedia` shim because jsdom does not implement it and
`useReducedMotion` reads it.

## Tier 4 - end-to-end journeys, Playwright (landed)

`npm run e2e` starts two servers: `e2e/stub-api.mjs`, a stand-in for the FastAPI contract, and a dev
server on port 3100 (override with `PORT`) running local preview auth. It therefore needs no Supabase
project and no backend. Preview has no Supabase session, so the BFF sends the `AUTH_PREVIEW_API_TOKEN`
the config provides; without that variable preview cannot reach any API. Point `PLAYWRIGHT_BASE_URL`
at an already running server to use a real stack instead and skip both.

| Spec | Journey |
| --- | --- |
| `e2e/auth.spec.ts` | An unauthenticated visit is sent to the sign-in page with a reason; a tampered cookie is rejected; preview sign-in keeps a signed-in visitor away from `/login`; a same-site `next` is honoured and an off-site one discarded (A-9) |
| `e2e/session.spec.ts` | Sign-out clears the session and returns to the guard; sign-out and preview refuse a cross-site caller |
| `e2e/theme.spec.ts` | The dark surface is the charcoal token, painted (compared by pixel, not by string); light stays light; a stored choice applies before the first paint and survives a reload |
| `e2e/pages.spec.ts` | The no-access page renders with a way back; an unknown path is guarded; the sign-in page carries its own title |
| `e2e/screens.spec.ts` | The dashboard renders with the real layout; a collection index shows its empty state; the media library renders; the sidebar navigates; the enquiries export returns a CSV; sign-out from the account menu works; the shell theme toggle paints the charcoal surface |

The stub answers the seven API calls a render needs and gives every collection an empty page, so these
journeys cover routing, the guards, the layout and the screens' empty states - not CRUD, which needs
the real backend.

## Deliberately not tested

- `components/ui/*` - vendored shadcn primitives, not our logic.
- `page.tsx` and `layout.tsx` files that only compose imported screens.
- Styling token values, other than the one end-to-end theme check.
- Mock data fixtures.

An accessibility pass with axe would need a new dependency; it is out of scope until that is agreed.

## Order of work

1. ~~Tier 1, then Tier 2~~ - done; roughly 190 cases of real logic with no new dependencies.
2. ~~Tier 3~~ - done for the field registry and the shared controls.
3. ~~Tier 4~~ - done; the journeys run against the stub. CRUD coverage needs the real backend.
4. ~~Wire `npm test` and `npm run e2e` into CI~~ - done (A-15). The dependency-audit step becomes
   blocking with A-14.
