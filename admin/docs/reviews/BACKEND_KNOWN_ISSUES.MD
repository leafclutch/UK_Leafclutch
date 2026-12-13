# Backend known issues and follow-ups

Compiled 2026-12-10 in `admin/docs/reviews/`, then trimmed to **backend-only** work.
Items resolved by an admin-app change (the former "Fixed in the admin app"
section) and items that are an admin or product decision (the former "Calls to
review" section) have been removed. This file now lists only what needs a change
in `Backend/` or its database.

The former `admin/docs/dashboard-aggregate-endpoint.md` proposal is merged in
below as section 3; that source file has been removed, so this section is now
its only home.

Paths without a prefix are relative to `Backend/`; `admin/...` paths are relative
to the repository root.

Contents:

1. Bugs (open)
2. Performance — database indexes
3. Performance — dashboard aggregate endpoint

---

## 1. Bugs (open)

### B1. An Editor cannot delete their own draft (open, backend)

**Applies to Editors only.** An Admin can already delete an unpublished record; this is about giving an Editor the same right until they submit for review.

**Expected.** An Editor can delete a record while it is still a draft — before it is submitted for review and before it is ever published.

**Actual.** Delete is Admin-only at every layer, so an Editor who creates a record can never remove it.

**Evidence.**

- Create is `require_staff`, delete is `require_admin`: `app/api/routes/admin_content.py:77` vs `:115`.
- The service refuses any published record and offers no Editor path: `app/services/admin_content.py:861`.
- The admin UI hides it too: `admin/features/content/collection-screen.tsx:1011` (`canDelete = isAdmin && …`), which also drops the whole ⋯ menu (`showMore`, `:1018`).
- Documented as intended — which is the part to overturn: `docs/design.md:172`, `docs/backend.md:464`.

**Impact.** An Editor's mistakes become orphan drafts only an Admin can clear.

**Proposed fix.**

- Route: make `DELETE /content/{collection}/{id}` `require_staff`.
- Service: when the actor is an Editor, allow deletion only if the record has never been published (`published_version_id IS NULL`), is not in review (`draft_state == 'draft'`), and is not a fixed collection. Admin behaviour is unchanged, including deleting an `in_review` draft.
- Open question: limit Editors to records they created (`created_by_user_id`), or allow any draft? "Until it is submitted for review" reads as any draft; ownership is stricter and safer.
- Tests: Editor deletes a draft; refused on `in_review`, on published and on fixed collections; Admin path unchanged.

*The admin half — showing Delete to an Editor under the same two conditions — is a small, separate change and ships with this one.*

### B2. A staff member's display name cannot be changed (open, backend)

**Expected.** An Admin can correct a display name.

**Actual.** The update contract accepts only `role` and `disabled`.

**Evidence.**

- `app/schemas/admin_users.py:37` — `UserPatch` allows `role` and `disabled` only (`extra="forbid"`).
- `app/services/admin_users.py:73` — `update_user` takes only `role` and `disabled`.
- The admin edit form maps only those two fields: `admin/features/auth/users-screen.tsx:78`.

**Impact.** A name typo is permanent; the only recovery is disable plus re-invite, which loses the user id and history.

**Proposed fix.** Add `name` to `UserPatch`. Change `name` in `public.users` directly. Audit metadata only. Contract change — needs sign-off.

### B4. Editors can upload and edit media but not delete it (open, backend)

Same class as B1. Upload, completion and patch are `require_staff`; delete is `require_admin` (`app/api/routes/admin_media.py:64-115`). An Editor can create media they cannot remove. The service already refuses media still referenced by content (`app/services/media.py:749`), so the safe rule is: an Editor may delete media they uploaded that nothing references; Admin behaviour is unchanged.

*The admin half — showing Delete to an Editor on the same rule — ships with this one.*

*The source file numbers the bugs B1, B2 and B4 — B3 is absent there; the gaps are kept as filed.*

---

## 2. Performance — database indexes

**Verdict: indexes exist and are documented. The open work is coverage for the
admin list reads, not a missing-index project.**

How this was checked (2026-12-10): `grep` for `Index(`, `index=True`,
`__table_args__`, `create_index` across `Backend/app/models` and
`Backend/migrations/versions`; the initial migration `0e53351bd321` contains
**55 `op.create_index` calls**, and `Backend/docs/schema.md` lists the indexes
per table. An earlier note in this workspace claiming "no indexes" was wrong —
it came from a prior search that did not reach the model `__table_args__`.

The public read paths are well-covered: `ix_*_published_order` (partial, live
rows), `ix_*_draft_version_id` / `ix_*_published_version_id`, plus the enquiries,
audit and auth index sets. The gaps are on the **admin console** reads, which
list every record including drafts, deleted rows and unfiltered pages, so they do
not match the partial-index predicates the public paths use.

### Gaps

| ID | Read | Gap (evidence) | Suggested index | What it helps |
|---|---|---|---|---|
| P1 | Media library, default list | `select(Media).where(deleted_at IS NULL).order_by(created_at DESC, id DESC)`, keyset cursor — `app/services/media.py:664-689`. Indexes on `media`: only `ix_media_uploader_user_id` and unique `(bucket, object_key)` (`docs/schema.md:353`, migration `:164`). No index backs the ordering, so each page sorts the live set. | `CREATE INDEX ix_media_live_created_at ON media (created_at DESC, id DESC) WHERE deleted_at IS NULL;` | Removes the sort from every page of the media library; keeps the keyset cursor O(log n). |
| P2 | Search on media, enquiries, invites | `lower(col) LIKE '%…%'` — `app/services/media.py:641-642`, `app/services/enquiries.py:246-248`, `app/services/admin_invites.py:87-88`. No index can serve a leading wildcard. | `pg_trgm` GIN on the lowered columns (`original_filename`, `alt_text`, `enquiries.name/email/company`, `invites.name/email`), or accept as-is at current volume. | Turns a full scan per keystroke into an index lookup once the tables grow. Only worth it if search latency becomes visible. |
| P3 | Enquiries, default view | `order_by(created_at DESC, id DESC)` with no status filter — `app/services/enquiries.py:343-360`. The only related index is `ix_enquiries_status_created_at (status, created_at DESC)` (`docs/schema.md:183`); a leading `status` means it cannot provide ordered output when the filter is absent. | `CREATE INDEX ix_enquiries_created_at ON enquiries (created_at DESC, id DESC);` | The unfiltered inbox — the default screen — stops sorting the whole table per page. |
| P4 | Content index ordering (faqs, projects, proof items, services …) | `where(deleted_at IS NULL).order_by(published_sort_order, id)` — `app/services/admin_content.py:336-345`, order from `app/services/content_registry.py:205-209`. The matching indexes are **partial**: `WHERE published_version_id IS NOT NULL AND deleted_at IS NULL` (`docs/schema.md:243,527,578`). The admin list includes drafts, so its predicate does not imply the index predicate and Postgres cannot use it. | A non-partial `(published_sort_order, id) WHERE deleted_at IS NULL` per ordered collection, or restructure the predicate. | Admin index screens (FAQ, projects, proof) sort on a covering index instead of a seq scan + sort. |
| P5 | Content index paging | Content list uses **OFFSET** (`decode_offset_cursor` → `.offset(offset).limit(limit+1)`, `app/services/admin_content.py:345-349`), unlike media/enquiries/audit which use keyset. | Keyset on `(published_sort_order, id)`, consistent with the other list routes. | OFFSET cost grows with page depth; keyset keeps deep pages flat. Pair with P4. |
| P6 | Approvals — active and expiring | The service filters `revoked_at IS NULL` and, for expiry, `expires_on`. Indexes on `approvals`: only the two partial uniques `uq_approvals_active_project_version` / `uq_approvals_active_proof_item_version` (`docs/schema.md:105-106`). No `expires_on` index. | `CREATE INDEX ix_approvals_active_expiry ON approvals (expires_on) WHERE revoked_at IS NULL;` | The approvals screen and the dashboard's "expiring soon" block stop scanning the approval table. |
| P7 | Audit activity counts | The dashboard activity block filters by `action` (`content.publish`, `content.draft`). Indexes on `audit_log`: `created_at`, `actor_user_id`, `(entity_type, entity_id)` (`docs/schema.md:126-128`) — no `action`. | `CREATE INDEX ix_audit_log_action_created_at ON audit_log (action, created_at DESC);` if the aggregate endpoint filters server-side. | The dashboard's publishes/edits counts use an index instead of filtering the whole audit window. |
| P8 | Version lists | `order_by(created_at DESC, id DESC)`, keyset — `app/services/admin_content.py:892-910`. No index on the version tables' `created_at`. | `(created_at DESC, id DESC)` on each `*_versions` table. | Low priority; grows with edit history. |


## 3. Performance — dashboard aggregate endpoint

**Status:** proposal — not implemented. The admin dashboard currently composes
this data from whole-list reads; this section is the contract for replacing them
with one call. (Taken from the former dashboard aggregate proposal.)

### Why

The dashboard needs a summary of the whole CMS. Today it makes, on an Admin
load:

- 7 × `GET /admin/content/{collection}` (reviewed collections), plus one
  `GET /admin/content/{collection}/{id}` per non-published record;
- 2 × the same collection reads again for approval targets, plus detail reads;
- `GET /admin/enquiries` plus one detail read per enquiry;
- `GET /admin/approvals?status=active`;
- `GET /admin/audit` (the whole retention window);
- `GET /admin/media`;
- `GET /admin/users` and `GET /admin/users/invites?status=pending`.

That is dozens of round-trips and an N+1 on content and enquiries. It grows with
the site. A single aggregate endpoint makes the dashboard one bounded call.

The same fan-out pattern appears in the admin's own list loaders
(`admin/lib/api/content.ts` `loadCollection`, `admin/lib/api/pickers.ts`
`loadPickerRecords`), which read a list and then one detail per record. They are
cached client-side (`"use cache: private"`, 5 minutes) as an interim, but that
hides the cost on revisits and does not make the first load faster — the
aggregate endpoint is the fix.

### Endpoint

```
GET /admin/dashboard?window_days=30
Authorization: Bearer <staff JWT>
```

- `window_days` — integer, 1–365, default `30`. Applies to `activity` and any
  future trend blocks.
- Auth: the same staff Bearer JWT as every `/admin/*` route. Role comes from
  `GET /auth/me`; the backend decides what an Editor may see (below).
- Errors: `401` unauthenticated, `403` wrong role, `503` dependency down —
  reuse the existing error envelope.

### Response

```json
{
  "generated_at": "2026-12-06T13:00:00Z",
  "window_days": 30,
  "content": {
    "pipeline": {
      "draft": 19,
      "in_review": 3,
      "published": 12,
      "unpublished_changes": 2,
      "total": 36
    },
    "by_section": [
      {
        "id": "sections",
        "label": "Page sections",
        "href": "/sections",
        "total": 8,
        "to_review": 2
      }
    ],
    "review_queue": {
      "total": 22,
      "items": [
        {
          "id": "0f0e…",
          "title": "About",
          "collection": "page-sections",
          "href": "/sections",
          "status": "draft",
          "section": "Page section",
          "owner": "Jane Doe",
          "updated_at": "2026-12-02T09:17:40Z"
        }
      ]
    }
  },
  "approvals": {
    "active": 3,
    "next_expiry": "2026-12-12",
    "expiring": [
      {
        "id": "9a1c…",
        "record_title": "Acme rebrand",
        "record_kind": "Project approval",
        "href": "/projects/9a1c…",
        "expires_on": "2026-12-12",
        "days_left": 6
      }
    ]
  },
  "enquiries": {
    "total": 10,
    "new": 4,
    "in_progress": 2,
    "closed": 4,
    "oldest_unanswered_days": 9
  },
  "media": { "total": 14, "private": 5 },
  "staff": {
    "active": 4,
    "mfa_enrolled": 3,
    "pending_invites": [
      {
        "id": "b2d4…",
        "name": "Sam Reed",
        "email": "sam@example.com",
        "role": "Editor",
        "expires_at": "2026-12-09T12:00:00Z"
      }
    ]
  },
  "activity": {
    "publishes": 12,
    "edits": 31,
    "contributors": 3,
    "last_change_at": "2026-12-06T12:58:00Z"
  },
  "recent_activity": [
    {
      "id": "c7e8…",
      "summary": "Published About",
      "actor": "Jane Doe",
      "created_at": "2026-12-06T12:58:00Z"
    }
  ]
}
```

### Field semantics

**`content.pipeline`** — one row per content record across the reviewed
collections (`page-sections`, `services`, `service-categories`, `projects`,
`proof-items`, `faqs`, `legal-pages`), bucketed with the existing derived-state
rule:

- no `published_version_id` → `draft` or `in_review` (from `draft_state`);
- `draft_version_id !== published_version_id` → `unpublished_changes`;
- otherwise → `published`.

`total` is the sum. Products and `site-settings` are excluded.

**`content.by_section`** — the six screens staff recognise. `services` and
`service-categories` merge into one row. `to_review` counts non-published
records in that group. `href` is the admin index route.

**`content.review_queue`** — every non-published record, newest first, capped at
50. `title` is resolved server-side with the same rules as the admin app (service
name, proof kind, FAQ question, page-section title, project title, legal title).
`updated_at` is ISO-8601 so the client formats relative time.

**`approvals`** — `active` is the count of live approvals. `next_expiry` is the
earliest `expires_on` among active approvals, or `null`. `expiring` is the active
approvals expiring within 14 days, ascending by `days_left`. `record_kind` is
`Project approval`, `Proof approval` or `Client approval`. `days_left` is
computed with the Europe/London civil-date rule already used by the approvals
API.

**`enquiries`** (Admin only) — counts by status; `oldest_unanswered_days` is
`floor(now - min(created_at))` over `status = "New"`, or `null`. Never include
message or note bodies.

**`media`** — live media count and how many are `private`. Soft-deleted rows are
excluded.

**`staff`** (Admin only) — `active` is non-disabled users; `mfa_enrolled` is
active users with `mfa_enrolled_at`; `pending_invites` mirrors
`GET /admin/users/invites?status=pending`.

**`activity`** (Admin only) — from `audit_log` within `window_days`:
`publishes` = `content.publish`, `edits` = `content.draft`,
`contributors` = distinct actors on any `content.*` action, `last_change_at` =
latest entry.

**`recent_activity`** (Admin only) — latest 5 audit entries, metadata only
(`summary`, `actor`, `created_at`); never message contents.

### Role scoping

| Block | Admin | Editor |
|---|---|---|
| `content` | yes | yes |
| `approvals` | yes | yes |
| `media` | yes | yes |
| `enquiries` | yes | **omit / null** |
| `staff` | yes | **omit / null** |
| `activity` | yes | **omit / null** |
| `recent_activity` | yes | **omit / null** |

The backend is the authority: an Editor request must not return the admin-only
blocks even if the client asks. The admin UI already hides those tiles for
Editors, but that is convenience, not security.

### Performance

- One aggregate query per block, or one CTE batch; no per-record detail reads.
  Titles come from the latest version payload in the same query.
- Target: p95 under 250 ms on the current data set.
- Suggested indexes: content version pointers by collection, `approvals.expires_on`
  where `revoked_at is null`, `enquiries.status`/`created_at`, `audit_log.created_at`
  and `audit_log.action`. Cross-reference section 2: version pointers,
  `enquiries.status`/`created_at` and `audit_log.created_at` **already exist**;
  `approvals.expires_on` (P6) and `audit_log.action` (P7) do not.
- Optional: `Cache-Control: private, max-age=30` is acceptable; `generated_at`
  tells the client how fresh the figures are. Do not cache across roles.

### OpenAPI fragment

```yaml
/admin/dashboard:
  get:
    summary: Dashboard summary
    operationId: getAdminDashboard
    tags: [admin]
    parameters:
      - name: window_days
        in: query
        required: false
        schema: { type: integer, minimum: 1, maximum: 365, default: 30 }
    responses:
      "200":
        description: Dashboard summary
        content:
          application/json:
            schema: { $ref: "#/components/schemas/DashboardSummary" }
      "401": { $ref: "#/components/responses/Unauthorized" }
      "403": { $ref: "#/components/responses/Forbidden" }
```

Add `DashboardSummary` (and its nested objects) to `components/schemas`,
mirroring the JSON above. Keep field names snake_case to match the rest of the
contract; the admin app maps them to camelCase in `lib/api/dashboard.ts`.

### Acceptance criteria

- An Admin load returns every block; an Editor load returns only `content`,
  `approvals` and `media`.
- `pipeline` counts equal the current list-endpoint derivation on the same data.
- `review_queue.items` titles match the admin app's `titleFor` rules.
- `oldest_unanswered_days` and `days_left` use the same civil-date rules as the
  existing enquiries and approvals endpoints.
- No enquiry message/note contents, no raw email addresses except staff invites,
  no storage keys or signed URLs.
- The admin `loadDashboard` can switch to one
  `authedRequest<DashboardSummary>("/admin/dashboard")` call with no UI changes
  beyond field mapping.
