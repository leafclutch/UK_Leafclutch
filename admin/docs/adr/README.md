# Architecture decision records — Leafclutch Admin

Short records of the decisions that shape `admin/`. Each states the context, the
decision, why it was taken, what it costs, and what was rejected. They describe
what the code does today, not aspirations.

Read an ADR when you are about to change something structural. If you reverse a
decision, add a new record that supersedes the old one; do not rewrite history
in place.

The backend's decisions live in `Backend/docs/adr/` and are not duplicated here;
this index links them where the admin depends on them.

| ADR | Decision | Status |
|-----|----------|--------|
| [0001](0001-separate-admin-app-bff.md) | A separate admin app behind a server-side BFF | Accepted |
| [0002](0002-signed-admin-cookie.md) | A signed stateless admin cookie carrying only `{sub, aal, exp}` | Accepted |
| [0003](0003-base-ui-primitives.md) | shadcn/ui on Base UI, not Radix | Accepted |
| [0004](0004-registry-driven-forms.md) | Forms are generated from a field registry | Accepted |
| [0005](0005-derived-content-state.md) | Content state is derived from version pointers, never stored | Accepted |
| [0006](0006-server-components-private-cache.md) | Server Components by default with a private per-session read cache | Accepted; amended by 0010 |
| [0007](0007-index-inspector-editor.md) | The index → inspector → editor surface pattern | Accepted |
| [0008](0008-auth-preview-mode.md) | `AUTH_PREVIEW=1` as a local-only fixture path | Accepted |
| [0009](0009-tailwind-css-first.md) | Tailwind CSS 4 CSS-first tokens, no config file | Accepted |
| [0010](0010-instant-navigation-caching.md) | Instant navigation: 5-minute private caches, cached session, Phase 2 client data cache | Accepted; Phase 1 done, Phase 2 planned |

Related backend decisions (do not duplicate): `Backend/docs/adr/0002`
(immutable content versioning), `0007` (Supabase Auth) and `0009` (BFF cookie
transport).
