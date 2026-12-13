# Pre-PR audit — Leafclutch Admin (`admin/`)

Status: one-shot audit, 12 December 2026. Read-only: no code was changed. Scope
is `admin/` only; `Backend/` and `Frontend/` are out of scope. Line numbers refer
to the code at the time of the audit; re-check them if a file has since moved.

**What this repo does:** `admin/` is a Next.js 16 staff CMS. Staff sign in through
Supabase Auth with a one-time code (TOTP), the server (a "BFF") holds the tokens
in HttpOnly cookies, and every edit is sent to a separate FastAPI backend. The
browser never sees a Supabase key or the API token.

**Assumed load:** a handful of staff (Admins and Editors) editing a few hundred
content records, with enquiries, media and the audit log growing over 12–24
months, running as a single BFF instance. Findings marked "breaks at load"
assume that growth.

Findings are numbered across groups so they can be referenced directly
("fix 1 and 5").

**Remediation (2026-12-13):** findings **1–20 are fixed** in the working tree —
the Must fix, Should fix and Nice to have groups — each with regression tests
where it is testable. The eleven smaller items at the end are addressed (fixed
or partly fixed, as marked there). Line numbers below are as filed; the fixes
may have moved them.

---

## Must fix

### 1. The unsaved-changes dialog can quietly delete a *different* record's edits

**Status: Fixed (2026-12-13).** The guard now persists every dirty record:
`saveAllDirty` in `collection-screen`, an all-tabs merge in `settings-screen`,
and `saveAll` in `sections-editor`.

`features/content/collection-screen.tsx:415-417,496-504,1572`;
`features/settings/settings-screen.tsx:84-88,90-123,297`;
`features/content/sections-editor.tsx:120-163,451`

- **What this is:** The "you have unsaved changes" guard is shown whenever *any*
  record has edits, but its Save button runs the save function, which only
  writes the *currently open* record, then reports success.
- **Problem:** Edit Figure 1, switch to Figure 2, edit that too, then click a
  sidebar link → "Save changes" writes only Figure 2 and navigates away.
  Figure 1's edit is gone with no prompt. The same happens on the Settings tabs
  and the Sections editor.
- **Fix:** Make the guard's save persist every dirty record, or make the guard's
  `dirty` flag cover only the open record.
- **If we skip it:** Editors lose work and will not know why.

### 2. Enquiry triage can revert another admin's change

**Status: Fixed (2026-12-13).** The stored draft is kept only while it has
unsaved edits; otherwise the screen reads the live record.

`features/enquiries/enquiries-screen.tsx:343-348,425-435`

- **What this is:** Each enquiry's status/reply draft is copied into state once
  when the screen loads and is never refreshed when the list refetches.
- **Problem:** Admin A opens a "New" enquiry; Admin B sets it "Closed"; A's tab
  refocuses and the list updates, but A's dropdown still shows "New". A clicks
  Save → writes "New", undoing B's change.
- **Fix:** Drop the stored draft when it is not dirty and read the live record
  instead.
- **If we skip it:** Two admins silently overwrite each other's triage.

### 3. Users screen can write back a stale role

**Status: Fixed (2026-12-13).** The fresh profile now refreshes the form's
stored values when the form is not dirty.

`features/auth/users-screen.tsx:84-89,112,131-147,149-164`

- **What this is:** When a user's sheet opens, the code re-reads the profile but
  updates only the displayed list, not the editable form values, which were
  seeded at mount.
- **Problem:** Admin B promotes a user to Admin; Admin A opens that user — the
  header chip updates but the Role field still says "Editor"; A saves → the
  promotion is undone.
- **Fix:** When the fresh profile arrives and the form is not dirty, refresh its
  stored values too (the media screen already does this).
- **If we skip it:** Saving an unrelated field can silently demote an admin.

### 4. The dashboard downloads the whole 12-month audit log on every render

**Status: Fixed (2026-12-13).** `loadDashboard` passes `from` to `listAudit`,
over a 42-day window (it keeps the six-week activity chart correct, not just the
30-day counts).

`lib/api/dashboard.ts:380-388`

- **What this is:** The dashboard computes a 30-day window but calls
  `listAudit()` with no date filter; `listAudit` walks every cursor page.
- **Problem:** At 100 audit rows a day, that is ~36,500 rows and ~365 sequential
  HTTP calls for a screen that shows 5 recent items and 30-day counts. It
  repeats after the 60-second cache.
- **Fix:** Pass the window: `listAudit({ from: <30 days ago> })`, using the
  `from`/`to` the endpoint already supports.
- **If we skip it:** The dashboard gets slower every week and eventually times
  out.

### 5. Dashboard and Approvals disagree on "days left"

**Status: Fixed (2026-12-13).** `daysUntil` deleted; the dashboard calls the
shared `daysLeft()` (Europe/London).

`lib/api/dashboard.ts:219-225` vs `lib/time.ts:44-57`

- **What this is:** Two copies of the same "days from today" rule. The dashboard
  uses UTC; the approvals screens use Europe/London civil dates.
- **Problem:** Around 23:00–00:00 UTC (and all summer time) they differ by a
  day, so an approval can appear on one screen as "14 days" and be dropped from
  the dashboard's expiring list (`> 14` filter).
- **Fix:** Delete `daysUntil` and call the shared `daysLeft()`.
- **If we skip it:** Expiring approvals are shown inconsistently, and one screen
  can miss them.

### 6. A saved write can be reported as failed, and retrying creates a duplicate

**Status: Fixed (2026-12-13).** Only the write is in the try; post-write reads
and cache refreshes no longer fail the action (`revalidateAfterWrite`, and a
version-based fallback record when the read-back fails).

`lib/actions/content.ts:52-61`; same shape in `lib/actions/users.ts:25-32`,
`lib/actions/media.ts:45-50`, `lib/actions/approvals.ts:26-31`

- **What this is:** After the write succeeds, a follow-up read and
  cache-revalidation run inside the same `try`. Any error there is caught and
  returned as `{ ok: false }`.
- **Problem:** The save PUT returns 200, then the read-back GET returns 503 → the
  user sees "could not save", presses Save again with the now-stale version id →
  the backend returns 409 and a second draft version already exists.
- **Fix:** Only the write belongs in the try; treat a post-write
  read/revalidate failure as success (or re-read without failing the action).
- **If we skip it:** Users get false errors and duplicate versions.

---

## Should fix

### 7. Media upload can be told to buffer an unlimited body

**Status: Fixed (2026-12-13).** The route rejects a missing, invalid or
over-limit `content-length` before `formData()` reads the body, alongside the
existing file-size check.

`app/api/admin/media/upload/route.ts:30-44`

- **What this is:** The size check only reads the declared `content-length`
  before `await request.formData()`, which loads the whole body into memory.
- **Problem:** A logged-in user (any Editor, at `aal2`) can send a request with
  no length (or a false small one) and a huge body, exhausting BFF memory.
- **Fix:** Enforce the cap while reading (reject when `content-length` is
  missing or over the limit, or stream with a byte counter).
- **If we skip it:** An authenticated user can take the admin down.

### 8. File type is checked only in the browser

**Status: Fixed (2026-12-13).** The route sniffs the file's magic bytes
(`sniffMediaType`) and rejects anything that is not an accepted image or PDF; the
allow-list is shared from `lib/media-types.ts`, and the approval-dialog input
gained `accept`.

`app/api/admin/media/upload/route.ts:44-90`; the approval-dialog input has no
`accept` at all.

- **What this is:** The "JPEG/PNG/WebP/AVIF/PDF" rule lives in the drag-drop
  handler; the route forwards `file.type` unchecked.
- **Problem:** Dragging a `.gif` is rejected, but choosing it via "All files", or
  uploading `.svg`/`.html` through the click path or a crafted request,
  succeeds and stores it publicly.
- **Fix:** Validate `file.type` (ideally magic bytes) against the allow-list in
  the route before creating the record.
- **If we skip it:** Arbitrary content types (script-capable SVG/HTML) can be
  stored and served.

### 9. The audit log stores a spoofable IP

**Status: Fixed (2026-12-13).** `requestMetadata` uses the shared `clientIp()`
(the trusted proxy hop), not the first `X-Forwarded-For` value.

`lib/auth/audit.ts:16-18` vs `lib/auth/route-helpers.ts:58-73`

- **What this is:** Audit uses the *first* (client-settable) `X-Forwarded-For`
  value; throttling deliberately uses the *last* (proxy-appended) one.
- **Problem:** A caller can send `X-Forwarded-For: 1.2.3.4` and the
  `sign_in_failed` audit row records it as the source.
- **Fix:** Use the shared `clientIp()` in `requestMetadata`.
- **If we skip it:** The audit trail — a security control — can be forged.

### 10. The login throttle map isn't actually bounded

**Status: Fixed (2026-12-13).** `recordFailure` evicts the oldest live entry
once the map is at `MAX_ENTRIES`.

`lib/auth/throttle.ts:38-49`

- **What this is:** The `MAX_ENTRIES` guard only removes *expired* entries;
  within the 15-minute window it keeps adding new keys.
- **Problem:** A flood of unique keys (for example varying the email) grows the
  map without limit, contradicting its own comment.
- **Fix:** Before inserting at capacity, evict an existing entry (or discard the
  new key).
- **If we skip it:** An unauthenticated flood can grow memory on the sign-in
  route.

### 11. Only media validates its record id; the others allow `../`

**Status: Fixed (2026-12-13).** A shared `assertId()` validates every record id
before it is interpolated, in `content`, `enquiries`, `users` and `approvals`;
`media` was refactored onto it.

`lib/api/media.ts:23-33` vs `lib/api/{content,enquiries,users,approvals,audit}.ts`

- **What this is:** `mediaPath()` rejects a non-UUID specifically because `fetch`
  normalises `..`; the other modules interpolate the id straight into the path.
- **Problem:** A server action called with `id: "../../users/<uuid>"` builds
  `/admin/enquiries/../../users/<uuid>`, which the browser resolves to a
  different admin endpoint. Server actions take client-supplied arguments.
- **Fix:** Validate the id (UUID) in each module, as media does.
- **If we skip it:** A caller can retarget a request at another endpoint (the
  backend still enforces roles, so this is defence in depth).

### 12. `listAudit` silently ignores the entity filter

**Status: Fixed (2026-12-13).** `listAudit` now forwards `entity_id`.

`lib/api/audit.ts:40-48`

- **What this is:** The hand-written parameter builder copies `from`, `to`,
  `actor_id`, `entity_type` but drops `entity_id`, which the type declares.
- **Problem:** `listAudit({ entity_id })` returns *every* entry unfiltered.
- **Fix:** Add `if (query.entity_id) params.entity_id = query.entity_id` (or
  reuse `auditParams`).
- **If we skip it:** A filtered "history of this record" view would show the
  whole log.

### 13. A 2xx with an empty or non-JSON body is treated as success

**Status: Fixed (2026-12-13).** `apiRequest` throws `invalid_response` for a
non-204 response whose body is empty or not JSON, instead of returning `null`.

`lib/api/http.ts:40-48,114-122`

- **What this is:** `readPayload` returns `null` for empty/unparseable text and
  `apiRequest` returns it as `T` with no content-type or shape check.
- **Problem:** If a PATCH returns 200 with an empty body, the UI toasts success
  though nothing changed (the data is `null`).
- **Fix:** For endpoints that return an object, throw when the body is empty or
  not JSON.
- **If we skip it:** Real backend failures look like successes.

### 14. Image dimensions are never recorded

**Status: Fixed (2026-12-13).** The dimensions UI stays (the backend stores and
returns `width`/`height` as client assertions). The upload route reads them from
the image header with `imageDimensions()` — PNG, JPEG, WebP and AVIF — and sends
them; a PDF stays null.

`app/api/admin/media/upload/route.ts:112-113`

- **What this is:** Upload always sends `width: null, height: null`, and nothing
  anywhere computes image size.
- **Problem:** Every image shows "—" for dimensions in the media library and
  pickers.
- **Fix:** Compute dimensions for image types on upload (or remove the
  dimensions UI).
- **If we skip it:** A displayed feature never works.

### 15. The media picker can hide existing images

**Status: Fixed (2026-12-13).** The filter now uses `!record.deleted_at`.

`lib/api/pickers.ts:88`

- **What this is:** It keeps media only when `record.deleted_at === null`, but
  the field is optional.
- **Problem:** A public image serialised *without* `deleted_at` (undefined) is
  filtered out, so editors cannot pick it. Everywhere else uses a truthiness
  check.
- **Fix:** Use `!record.deleted_at`.
- **If we skip it:** Some existing images vanish from the picker.

### 16. The verification dialog is a keyboard trap on reset and invite

**Status: Fixed (2026-12-13).** `MfaForm` is dismissible (Escape / any
dismissal calls `onBack`), and the reset and accept-invite screens pass an
`onBack` ("Back to sign in").

`features/auth/mfa-form.tsx:53-54`; `features/auth/reset-password-screen.tsx:310`;
`features/auth/accept-invite-screen.tsx:210`

- **What this is:** The TOTP dialog is always `open`, has no close button and no
  `onOpenChange`; sign-in passes an `onBack`, reset and invite do not.
- **Problem:** A user on the reset or invite flow who has lost their
  authenticator presses Escape and nothing happens — no close, no back; they
  must reload. This fails WCAG 2.1.2 (no keyboard trap).
- **Fix:** Give the reset/invite instances a dismissible path (`onBack`), or make
  the dialog closable.
- **If we skip it:** Keyboard-only users get stuck.

### 17. Dead code and a wrong status enum

**Status: Fixed (2026-12-13).** `lib/types/api.ts` deleted; `ENQUIRY_STATUSES`
in `lib/types/content.ts` corrected to the real wire values
`"New" | "In progress" | "Closed"`.

`lib/types/api.ts`; `lib/types/content.ts:84-86`

- **What this is:** `lib/types/api.ts` (~300 lines) has zero importers and
  re-declares the contract with drifted shapes. `types/content.ts` defines
  `EnquiryStatus` as `"new" | "in_progress" | "closed"`, but the real wire values
  are `"New" | "In progress" | "Closed"`.
- **Problem:** Both are unused today, so nothing breaks yet — but
  `status: "new"` type-checks and is always false against a real response: a
  silent trap for the next edit.
- **Fix:** Delete `lib/types/api.ts`; remove or correct the duplicate enum.
- **If we skip it:** Someone imports the wrong types and ships a bug that passes
  typecheck.

---

## Nice to have

### 18. Debounced search can drop a date you just picked, and leaks its timer

**Status: Fixed (2026-12-13).** The debounce now reads the latest date range when
it fires (`setFilters` functional update), and both `enquiries-screen` and
`media-screen` clear the timer on unmount.

`features/enquiries/enquiries-screen.tsx:360,440-447`;
`features/content/media-screen.tsx:157,267-270`

- **What this is:** The 250 ms debounce captures `from`/`to` at the moment you
  type; the timer is never cleared on unmount.
- **Problem:** Type a query, then change the date range within 250 ms → the
  pending timer fires with the old dates and discards the new range.
- **Fix:** Read the current dates when the timer fires (via refs/functional
  update) and clear the timer in a cleanup effect.
- **If we skip it:** Occasional "my filter reverted" bug reports.

### 19. Six unused dependencies

**Status: Fixed (2026-12-13).** `date-fns`, `@tiptap/react`, `@tiptap/pm`,
`@tiptap/starter-kit`, `@tanstack/react-table` and `motion` removed from
`package.json`; the install and audit surface shrink with them.

`package.json`

- **What this is:** `date-fns`, `@tiptap/react`, `@tiptap/pm`,
  `@tiptap/starter-kit`, `@tanstack/react-table` and `motion` have zero imports
  anywhere (verified, including CSS/config). The table is a hand-built wrapper
  over `ui/table`.
- **Fix:** Remove them; this also shrinks the `npm audit` surface.
- **If we skip it:** Slower installs, a larger attack surface, and a permanently
  advisory audit gate.

### 20. Unnecessary client components and an unhandled rejection

**Status: Fixed (2026-12-13).** Dropped `"use client"` from `table.tsx` and
`label.tsx`; `track()` now marks its rejected promise handled, so an ignored
return value cannot raise an unhandled rejection.

`components/ui/table.tsx:1`, `components/ui/label.tsx:1`;
`hooks/use-action-toast.ts:28-47`

- **What this is:** `table.tsx` and `label.tsx` are plain HTML wrappers marked
  `"use client"`, so static tables hydrate on the client. `track()` returns the
  raw promise while only feeding a copy to the toast, so a future caller without
  a `try/catch` raises an unhandled rejection.
- **Fix:** Drop `"use client"` from the two wrappers; have `track()` return a
  `.catch` that re-throws after the toast handles it.
- **If we skip it:** Slightly larger bundles and a latent unhandled-rejection
  warning.

---

## Verdict

The security core (BFF cookies, CSRF, `aal2`, role guards, secret handling) is
genuinely solid; the real risk is in editor state. Three of the top six are
silent data loss on multi-record screens, and the dashboard has two
correctness/performance bugs. Fix findings 1–6 first.

**Lean: ~-350 lines, -6 dependencies possible** (dead `types/api.ts` plus the
unused packages, with several duplicated helpers to merge).

## Also found, left out to stay within 20

The eleven smaller items, with their remediation (2026-12-13):

- Settings workflow badge goes stale after save (`settings-screen.tsx`) —
  **fixed**: the screen tracks the saved record, so the badge, the revision line
  and the in-review gate all update after a save.
- Editable list rows keyed by array index (`record-list-field.tsx`) — **fixed**:
  rows now carry stable keys held in state and moved with the row.
- Post-create page calculation reads pre-create state (`collection-screen.tsx`) —
  **fixed**: the page is computed from the unfiltered record count, so a new
  record is revealed even with a filter active.
- Near-duplicate helpers (`clampToVerticalList`, date parse, `titleFor`, `trim`,
  `isRecord`) — **partly fixed**: `clampToVerticalList` (shared module) and
  `trim` (`lib/text.ts`) are merged; `titleFor` takes two different inputs,
  `isRecord` has a single copy, and the civil-date parse already lives in
  `lib/time.ts`, so those are left as they are.
- Empty strings inside array payloads are not nulled (`content.ts`) — **fixed**:
  `contentPayload` now recurses through arrays and nested objects.
- The CSV export sends `Accept: application/json` — **fixed**: `apiRequestText`
  now asks for `text/csv`.
- A caller-cancelled request is mislabelled `network_error` — **fixed**: an
  aborted request is now `request_cancelled`.
- `resetPasswordForEmail` errors are ignored but audited — **fixed**: the reset
  is audited only when the send succeeded.
- The media debounce timer is not cleared — **fixed**: cleared on unmount, with
  `enquiries-screen`.
- Non-content cached loaders have no cache tag — **fixed**: `media`,
  `enquiries`, `users`, `approvals` and `pickers` loaders now carry tags their
  writes invalidate. The audit page is read-only and the dashboard is a composed
  summary, so both stay untagged.
- The approvals filter test passes trivially — **fixed**: replaced with a
  two-row test that proves the default queue and a state filter show and hide the
  right rows.

## Not checked

The auth, transport, proxy and every route handler were read in full, and each
Must/Should finding was verified against the code. Breadth over `features/**`,
`components/**`, tests and config came from parallel reviewers whose top
findings were re-read and confirmed. No Vitest/Playwright suite was run
(read-only audit), and `Backend/`/`Frontend/` were out of scope. Because
findings 1–6 are runtime/state bugs, a green `npm test` does **not** mean they
do not exist.