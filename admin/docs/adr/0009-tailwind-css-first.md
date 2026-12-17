# 0009 — Tailwind CSS 4 CSS-first tokens, no config file

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Admin maintainers
- **Related:** [`DESIGN.MD`](../design/DESIGN.MD) §2

## Context

Tailwind CSS 4 is CSS-first: theme values are declared with `@theme` and CSS
custom properties, not in a `tailwind.config.*` file. The admin also ships many
semantic tokens (surfaces, tones, shadows, radii, brand colours) and a
class-based dark mode. Most Tailwind examples online still assume a JavaScript
config.

## Decision

Tokens live in `app/globals.css` as CSS custom properties, with dark-mode
overrides on `.dark` and app roles (`--success`, `--warning`, `--info`,
`--violet`, `--brand-*`, `--shadow-*`) declared alongside the stock shadcn roles.
**There is no `tailwind.config.*` file and none is created.** Brand and token
changes need owner approval (`DESIGN.MD` §8.1).

## Why

- One place defines colour, radius and depth for both themes, and the UI reads
  role names rather than raw values.
- Tailwind 4's own model is CSS-first; a config file would fight it.

## Consequences

- Snippets that reference `tailwind.config.js` must be translated to `@theme`.
- No arbitrary radii or hard-coded hex; extend the tokens instead
  (`AGENTS.md`, `DESIGN.MD` §8.3).
- Theme switching is a `.dark` class, applied before paint by an inline script;
  that inline script is why the CSP is still report-only.

## Alternatives considered

- **A `tailwind.config.*` file:** rejected — against Tailwind 4's CSS-first model
  and forbidden by `AGENTS.md`.
- **A component library's own theming:** rejected — the app deliberately owns its
  tokens so the public site and the admin can share the brand values.
