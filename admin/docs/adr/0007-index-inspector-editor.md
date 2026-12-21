# 0007 — The index → inspector → editor surface pattern

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`DESIGN.MD`](../design/DESIGN.MD) §4, [`PHASES.MD`](../product/PHASES.MD)

## Context

Every list screen began life as the same shape: a ~236–320px rail of records
beside one always-visible form, for FAQs, services, proof, legal, projects,
enquiries and users. The shared component was built to edit one record safely,
but **browsing a body of work — the most common admin task — never got its own
surface**. Editing was the default state, and every screen looked the same.

## Decision

Screens follow **index → inspector → editor**, chosen by the task:

| Task | Surface |
|------|---------|
| Default view of a screen | Table or card grid (index) |
| Read one record, keep the list | Sheet (inspector) |
| Edit more than five fields, Markdown or media | Dedicated page (editor) |
| Yes/no, or create five fields or fewer | Dialog |
| Toggle, reorder, filter, select | Inline, no surface |
| Move to another screen | Link, same tab |

The index is the default; editing is a deliberate step. New screens lead with a
table or card grid that links to a dedicated editor route; the older
rail-beside-form layout is retired one screen at a time as each migrates.

## Why

- Browsing deserves its own surface; the rail forced editing screens to double as
  index screens.
- A single small vocabulary (index, sheet, page, dialog, inline) is faster to
  learn than thirteen bespoke layouts.

## Consequences

- More routes and sheets to build, and a per-screen migration rather than one
  sweep.
- Migrations proceed **one screen per commit**, with the old rail deleted only
  after the new index is verified — never two half-migrated patterns on one
  screen.
- This decision folds in the former `docs/UPGRADE.MD` proposal, which is now
  removed; its rule lives here and in `DESIGN.MD` §4.

## Alternatives considered

- **Keep the rail + always-visible form:** rejected — flat, editing-by-default,
  and no way to scan a collection.
- **Thirteen bespoke layouts:** rejected — no shared vocabulary, more code.
