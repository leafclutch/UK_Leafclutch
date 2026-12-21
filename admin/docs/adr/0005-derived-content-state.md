# 0005 — Content state is derived from version pointers, never stored

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** Backend ADR [0002](../../../Backend/docs/adr/0002-immutable-content-versioning.md), [`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md) §6, [`DESIGN.MD`](../design/DESIGN.MD) §3.5.1

## Context

Editorial content uses identity rows with `draft_version_id` and
`published_version_id` pointers (Backend ADR 0002). The UI needs to show four
states — draft, in review, published, unpublished changes — and act on them. A
second, stored `status` column would be easy to display but would drift from the
pointers the moment a publish or rollback changed them.

## Decision

The backend stores only a version's `draft_state` (`draft` or `in_review`) and the
two pointers. The admin **derives** the display state in `lib/content-state.ts`:

- no `published_version_id` → `draft` or `in_review` from `draft_state`;
- `draft_version_id !== published_version_id` → `unpublished_changes`;
- otherwise → `published`.

Every consumer reads those helpers, and tones come from `CONTENT_STATE_TONES`.

## Why

- One source of truth. A publish swaps a pointer; the state changes with it and
  cannot disagree.
- It matches the backend exactly, so the admin never needs a status field the
  contract does not have.

## Consequences

- The derivation is central and tested (`tests/lib/content-state.test.ts`); a
  wrong branch would mislabel every record, so it is not inlined ad hoc.
- Publishing and unpublishing are pointer moves on the backend, not UI state.

## Alternatives considered

- **A stored `status` column:** rejected — two sources of truth, guaranteed to
  drift on the first rollback or concurrent edit.
- **Deriving on the backend and returning a status:** rejected — the pointer
  data is already in the payload, and the admin needs the raw pointers for
  version history anyway.
