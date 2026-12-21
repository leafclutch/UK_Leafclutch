# 0003 — shadcn/ui on Base UI, not Radix

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`DESIGN.MD`](../design/DESIGN.MD) §3, `AGENTS.md`

## Context

shadcn/ui ships its components in two flavours: the long-standing Radix-based
style and newer styles built on [Base UI](https://base-ui.com). Most examples and
copy-paste snippets online assume Radix. The primitive layer is the foundation
for every screen's keyboard, focus and menu behaviour.

Running both primitive libraries would mean two focus-management models, two
portal implementations and two style languages in the same app.

## Decision

Primitives come from the shadcn/ui CLI in the **`base-nova` style, on Base UI**
(`@base-ui/react`) and are owned by the repo in `components/ui/`. No Radix
primitives are added. Default to the dedicated component before hand-building:
`Select` and every menu/popover/calendar use Base UI and the shared surfaces
(`AGENTS.md`, `DESIGN.MD` §3).

## Why

- One primitive system means one set of keyboard, focus and `aria` semantics to
  learn and test.
- The `base-nova` style is what the installed CLI produces, so generated and
  hand-edited components stay consistent.

## Consequences

- Radix-based shadcn examples do **not** drop in and must be translated.
- Macros and props differ from most tutorials; verify against installed types in
  `node_modules` rather than memory.
- Native `<select>` is still banned (use `components/ui/select.tsx`).

## Alternatives considered

- **Radix:** more examples and community snippets; rejected to avoid two
  primitive systems and because the project's components are already Base UI.
- **Hand-built primitives:** rejected — reimplements focus, portals and keyboard
  handling that the library already gets right.
