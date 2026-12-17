# BACKEND_REQUEST.MD — Expose staff (two-person) approval state

| | |
|---|---|
| **Status** | Open — awaiting backend |
| **Raised** | 15 Dec 2026 |
| **Affects** | `app/schemas/admin_content.py`, `app/services/admin_content.py`, `app/services/content_registry.py`, `docs/openapi.yaml` |

## Problem

A legal page can only be published after a second Admin (not the author) approves the current
draft. The backend enforces this on publish (`LegalPageAdapter.validate_publish`,
`content_registry.py:760-776`) and records it on the version (`LegalPageVersion.approver_id` /
`approved_at`, `models/editorial.py:294-301`), but none of that state is returned by the
content read endpoints.

`ContentItemSummary.approval` is *client* approval and is always `null` for legal pages. The
`draft` version in `ContentItemDetail` and the version history expose no `approver_id` /
`approved_at`. So a caller cannot tell whether the current draft is approved, and can only
find out by attempting a publish and receiving `409`.

## Requested changes

Additive, read-only fields on `ContentItemSummary` (`ContentItemDetail` inherits them).
No writes, no migrations, no schema change — the data already exists on the version rows.

### R1 — Staff approval state *(required)*

```python
class StaffApproval(AdminContentModel):
    approved_by: UserSummary
    approved_at: datetime

class ContentItemSummary(AdminContentModel):
    # ... existing fields ...
    requires_staff_approval: bool = False
    staff_approval: StaffApproval | None = None
    draft_author: UserSummary | None = None
```

- `requires_staff_approval` — true for collections whose current draft must carry a staff
  approval before publish (today `legal-pages`; `products` later). Avoids hard-coding the
  collection name in clients.
- `staff_approval` — the approval on the **current draft version**, or `null` when it is not
  approved. `null` is the gate.
- `draft_author` — the **author** of the current draft version (`author_id`). Must not be
  `created_by_user_id`: the approval clone preserves `author_id` but sets
  `created_by_user_id` to the approver, so `created_by` would name the wrong person.

### R2 — Publish eligibility *(recommended)*

The publish gates already live in each adapter's `validate_publish`. Surface the outcome so
callers never re-implement the rules:

```python
class ContentItemSummary(AdminContentModel):
    # ... existing fields ...
    can_publish: bool = True
    publish_blocked_reason: (
        Literal[
            "staff_approval_required",
            "client_approval_required",
            "client_approval_expired",
        ]
        | None
    ) = None
```

- `can_publish` — `false` exactly when `POST .../publish` on the current draft would return
  `409`. Same predicate as `validate_publish`, so button state cannot disagree with the server.
- `publish_blocked_reason` — machine-readable reason, `null` when publishable.

## Semantics

| Field | Populated when |
|---|---|
| `requires_staff_approval` | Always. `true` for legal-pages, `false` for everything else. |
| `staff_approval` | `requires_staff_approval` and the current draft has `approver_id` + `approved_at` set (and, for legal, `approver_id != author_id` — already a DB check constraint). |
| `staff_approval` after an edit | `null` again — `save_draft` writes a new version with no `approver_id`, so the gate re-arms. |
| `draft_author` | When a current draft version exists; `null` otherwise. |
| `can_publish` / `publish_blocked_reason` | Always / when blocked, evaluated on the current draft. |

For `products`, `staff_approval` is present when `approved_for_uk`, `approved_by_user_id` and
`approved_at` are set; the "differs from author" clause applies to legal only.

## Wire example

`GET /api/v1/admin/content/legal-pages/{id}` — approved draft:

```json
{
  "collection": "legal-pages",
  "key": "privacy",
  "draft_state": "draft",
  "requires_staff_approval": true,
  "staff_approval": {
    "approved_by": { "id": "…", "name": "Priya Shah" },
    "approved_at": "2026-12-15T09:41:00Z"
  },
  "draft_author": { "id": "…", "name": "Sandesh Thapa" },
  "can_publish": true,
  "publish_blocked_reason": null
}
```

After the draft is edited (gate re-armed):

```json
{
  "requires_staff_approval": true,
  "staff_approval": null,
  "draft_author": { "id": "…", "name": "Sandesh Thapa" },
  "can_publish": false,
  "publish_blocked_reason": "staff_approval_required"
}
```

A non-legal record is unchanged: `requires_staff_approval: false`, `staff_approval: null`,
`can_publish: true`.

## Implementation notes

- Compute in `_item_summary` / `_item_summaries` (`services/admin_content.py:219-283`). Extend
  the adapter protocol with `requires_staff_approval: bool` and
  `staff_approval(version) -> StaffApproval | None`; default them to no-op in `BaseAdapter` so
  only `LegalPageAdapter` (and later `ProductAdapter`) implement real logic.
- Resolve `draft_author` through the existing `_user_map` helper; add the draft version's
  `author_id` to the id set it loads.
- Keep `can_publish` / `publish_blocked_reason` on the same predicate as `validate_publish`
  (extract a small `publish_block(...) -> reason | None` if needed) so there is one source of
  truth.
- Regenerate `docs/openapi.yaml` from the Pydantic models.

## Tests

- Approved legal draft → `staff_approval` present, `can_publish: true`,
  `requires_staff_approval: true`.
- Draft edited after approval → `staff_approval: null`, `can_publish: false`,
  `publish_blocked_reason == "staff_approval_required"`.
- `draft_author` is the original author after the approval clone (i.e. `author_id`, not the
  approver's `created_by_user_id`).
- Non-legal collection → `requires_staff_approval: false`, `staff_approval: null`,
  `can_publish: true`.
- Project/proof awaiting client approval → `can_publish: false`,
  `publish_blocked_reason == "client_approval_required"`.
- Existing tests still pass (fields are additive with defaults).

## Out of scope

- Approving, revoking or expiring legal approval — Phase 1 has no expiry or revocation.
- Public site — drafts and unapproved legal copy stay undisclosed.
- Roles/permissions — approve stays Admin-only, self-approval stays forbidden.
