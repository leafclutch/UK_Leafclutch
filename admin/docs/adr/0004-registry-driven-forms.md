# 0004 — Forms are generated from a field registry

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`ARCHITECTURE.md`](../architecture/ARCHITECTURE.md) §6, [`DESIGN.MD`](../design/DESIGN.MD) §3.2

## Context

The app edits many similar collections (page sections, services, projects,
proof, FAQs, legal pages, settings). Each screen's form needs labels, controls,
max lengths, publish requirements and read-only rules. Hand-building a form per
screen produced duplicated markup and drift: the same field rendered differently
on two screens, and a publish requirement enforced in one place and forgotten in
another.

## Decision

Field metadata lives in `config/*-fields.ts` as `FieldDefinition`s.
`features/content/field-renderer.tsx` maps a definition to a control, and
`field-group-form.tsx` renders a group with dotted-path reads and writes. Adding
a field is a **config change**, not a new component; a genuinely new input type
is added once in the renderer.

## Why

- One place defines the label, control, limit and publish requirement, so the UI
  cannot disagree with itself.
- The registry is the contract the tests exercise
  (`tests/features/content/field-renderer.test.tsx`), so a new control is covered
  where it matters.

## Consequences

- The renderer carries the complexity: it owns every special state (read-only,
  note, fixed, media-list, block-list, action-link) and keeps growing with care.
- A one-off layout is discouraged; `FieldGroupForm` responds to its own width, so
  a section renders well in a page or a side panel without a bespoke form.
- Values are stored as the platform gives them; there is no wrapper type per
  field.

## Alternatives considered

- **A bespoke form per screen:** rejected — the duplication and drift described
  above.
- **A generic schema-driven UI library:** rejected — a new dependency for
  behaviour the existing registry already covers.
