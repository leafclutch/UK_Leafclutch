# Design system — Leafclutch Admin

The visual, interaction and accessibility rules for the staff-facing app. It
documents what the code already does; it is not an aspirational style guide.
Where this file and a primitive disagree, the primitive is the reference and
this file is the bug.

| | |
|---|---|
| Status | Current |
| Scope | `admin/` only (public site and backend UI are out of scope) |
| Source of truth | `app/globals.css` (tokens), `components/ui/*` (primitives), `components/shared/*` (composed patterns) |
| Verified against | `744bf3f`, 8 December 2026 |
| Governing conventions | `admin/AGENTS.md` |
| Change rule | Token, brand and typography changes need owner approval (see §9) |

---

## 1. Principles

1. **Find the field, change it, publish.** The panel is a form-first CMS, not a
   replica of the public site. Every screen optimises for locating a record and
   completing one task, not for browsing.
2. **Index first, act second.** A list opens on a table or card grid. Reading a
   short record uses a sheet; editing a long one uses a dedicated page. A form
   never opens a screen.
3. **State is colour plus words.** Draft, review, published and unpublished
   states always carry a label and a dot or icon. Colour is never the only
   signal (`lib/tone.ts`, `components/shared/status-badge.tsx`).
4. **Depth from surfaces, not decoration.** A tinted page, white cards and
   layered shadows create separation. No gradients behind body copy, no blurred
   header masks, no left-edge colour bars.
5. **The safe action is the easy action.** Primary is the next intended step;
   destructive actions are tinted red and the confirm button names the
   consequence so it is unambiguous without re-reading the body
   (`components/shared/confirm-dialog.tsx`).
6. **Accessible by construction.** Keyboard, focus, labels, announcements and
   reduced motion are part of a component's definition of done, not a later
   pass.

---

## 2. Foundations

### 2.1 Brand and colour

The palette is sampled from the Leafclutch logo and held as CSS custom
properties in `app/globals.css:71-189`. Values are OKLCH; dark mode overrides
the same names on `.dark`.

**Brand tokens**

| Token | Light | Dark | Use |
|-------|-------|------|-----|
| `--brand-navy` | `oklch(0.197 0.095 264.6)` | `oklch(0.24 0.08 265)` | Logo field, primary surface |
| `--brand-navy-deep` | `oklch(0.212 0.117 264.4)` | `oklch(0.12 0.05 265)` | Emblem field, deep accents |
| `--brand-green` | `oklch(0.799 0.271 142.5)` | same | Leaf mark, selection, small accents |

The interface itself is neutral with a faint navy undertone in light mode and
plain charcoal in dark mode. Brand colour is reserved for the logo, the primary
action, page and section headings, the active nav icon and selection. It is
never used as a large background or behind white text.

**Semantic roles** (`app/globals.css:71-130`)

| Role | Light intent | Dark intent |
|------|--------------|-------------|
| `--background` | Tinted page | Charcoal page |
| `--foreground` | Near-black text | Off-white text |
| `--card` / `--popover` | Pure white surface | One step above the page |
| `--primary` | Navy action | Mature forest green |
| `--secondary` | Muted control surface | Charcoal control surface |
| `--muted` / `--muted-foreground` | Subtle fill / secondary text | Same roles, lifted for contrast |
| `--accent` | Hover and selected fill | Hover and selected fill |
| `--destructive` | Red for delete and errors | Lighter red for dark surfaces |
| `--success` | Published, approved | Same semantic, dark-safe |
| `--warning` | In review, caution | Same semantic, dark-safe |
| `--info` | Informational, approve | Same semantic, dark-safe |
| `--violet` | Draft state | Same semantic, dark-safe |
| `--border` / `--input` | Visible non-text boundary | Translucent boundary |
| `--ring` | Focus indicator | Green focus indicator |

`--success`, `--warning`, `--info` and `--violet` are app additions, not stock
shadcn roles. Use the role names, never a raw colour.

**Tone system** — `lib/tone.ts` maps six tones to a stable set of surfaces so
meaning stays consistent across components:

| Tone | Meaning | Text/icon | Soft badge | Record wash |
|------|---------|-----------|------------|-------------|
| `neutral` | No state, default | `text-foreground` | muted | grey |
| `info` | Information, approve, unpublished changes | `text-info` | blue | blue |
| `success` | Published, saved, active | `text-success` | green | green |
| `warning` | In review, expiring, caution | `text-warning` | amber | amber |
| `danger` | Delete, failure, forbidden | `text-destructive` | red | red |
| `violet` | Draft | `text-violet` | purple | purple |

Rules:

- Use `toneSoft` for badges and chips, `toneChip` for icon wells, `toneText`
  for figures, `toneWash` only for a record-card top wash.
- `toneDeep` in `lib/tone.ts:80-87` is the single place with literal hex
  gradients. Do not copy that pattern; extend the tokens instead.
- No new hard-coded hex values, no inline `style` objects (`AGENTS.md`).
- Text must meet WCAG 2.2 AA contrast: 4.5:1 for normal text, 3:1 for large
  text and meaningful non-text boundaries. Re-validate any token change with a
  contrast checker in both themes.

**Theme handling** — the theme is class-based (`.dark`), persisted in
`localStorage.theme`, and otherwise follows `prefers-color-scheme`. An inline
script in `app/layout.tsx:21-31` applies it before paint to avoid a flash;
`components/shared/theme-boot.tsx` re-applies it after React's development
remount and mirrors the class onto native `color-scheme`. `Shift+D` toggles it.
There is no theme provider and no flash of the wrong surface.

### 2.2 Typography

Manrope, loaded with weights 400/500/600/700 (`app/layout.tsx:9-13`). The same
face serves UI and headings (`--font-heading` aliases `--font-sans`).

| Role | Size / line | Weight | Tracking | Where |
|------|-------------|--------|----------|-------|
| Page title | 32px / 1.12, 36px from `sm` | 600 | `-0.03em` | `PageHeader` h1 |
| Section heading | 17px / snug | 600 | `-0.01em` | Record card title |
| Body / control | 15px | 400–500 | normal | Inputs, table cells, buttons |
| Description | 16px / relaxed | 400 | normal | Page descriptions |
| Metadata | 14px | 400–500 | normal | Table heads, help text, badges |
| Error heading | 20px | 600 | `-0.02em` | `ErrorState` |
| Micro-label | 12px | 500–700 | normal | Counters, kbd hints, dense metadata |

Rules:

- Body and table copy stay 15–16px; metadata 14px. AGENTS.md sets 14px as the
  floor, but the code still uses 12px for dense tertiary hints — counters,
  keyboard labels, command-palette groups, enquiry metadata and compact version
  tags. Treat each existing use as a documented exception and fold new ones into
  14px where space allows.
- Measure is constrained in `ch`: page description `62ch`, empty-state copy
  `46ch`, error copy `54ch`. Do not set body text to the full viewport width.
- Numerals in tables, counts and timestamps use `tabular-nums`.
- Weight carries hierarchy before size does. Avoid inventing intermediate
  sizes; use the roles above.
- Copy is British English and sentence case (§8).

### 2.3 Spacing and density

Tailwind's 4px base unit (`--spacing: 0.25rem`) with no custom spacing scale.
The values below are the ones the app actually reuses:

| Token | Value | Typical use |
|-------|-------|-------------|
| `1` | 4px | Icon-to-label gap, tight inline gaps |
| `1.5` / `2` | 6 / 8px | Chip and small-button gaps |
| `3` / `4` | 12 / 16px | Card padding, table cell padding, header gaps |
| `5` / `6` | 20 / 24px | Page header bottom padding, dialog padding |
| `8` / `10` | 32 / 40px | Section rhythm, page padding on desktop |
| `gap-8` | 32px | Between dashboard sections |

Shell paddings: content `px-5 py-8`, `lg:px-10 lg:py-10`
(`app/(dashboard)/layout.tsx:30`). Cards use 16px internal spacing (12px for
`size="sm"`). Tables use `px-4 py-4` cells and a 48px header row.

Density is comfortable, not compact: one primary task per viewport, generous
section rhythm, and no dense spreadsheet styling. Do not compress controls to
fit more rows; use pagination (§4.4).

### 2.4 Layout, shell and grid

```
┌ sidebar (16rem, floating) ┬ inset ─────────────────────────────┐
│ brand                     │ topbar (64px, sticky, 12px inset)  │
│ role-filtered navigation   ├────────────────────────────────────┤
│                           │ page: px-5 py-8 / lg:px-10 lg:py-10│
│                           │ PageHeader                         │
│                           │ content                            │
└───────────────────────────┴────────────────────────────────────┘
```

| Element | Spec | File |
|---------|------|------|
| Sidebar width | `16rem`; icon rail `3rem`; mobile sheet `18rem` | `components/ui/sidebar.tsx:26-28` |
| Sidebar treatment | Floating `rounded-3xl` card inset from the viewport, ring and shadow; stays inset when collapsed | `components/ui/sidebar.tsx:226-238` |
| Topbar | `h-16`, sticky at `top-3`, `mx-4` / `lg:mx-6`, `rounded-2xl`, translucent background with `backdrop-blur-xl` | `components/layout/app-topbar.tsx:73` |
| Content | `px-5 py-8`, `lg:px-10 lg:py-10` | `app/(dashboard)/layout.tsx:30` |
| Page header | Bottom rule, title left, actions and meta right, wraps below `sm` | `components/shared/page-header.tsx` |
| Dashboard grid | 1 column, 6 columns from `md`, 12 from `lg`, 12–16px gaps | `app/(dashboard)/page.tsx:53` |

Breakpoints are Tailwind defaults; the app defines no custom screens:

| Prefix | Min width | Role |
|--------|-----------|------|
| `sm` | 40rem / 640px | Page title scaling; header actions wrap |
| `md` | 48rem / 768px | Sidebar appears; 6-column grid |
| `lg` | 64rem / 1024px | Desktop content padding; 12-column grid; editor rail |
| `xl` | 80rem / 1280px | Wide dashboard only |
| `2xl` | 96rem / 1536px | Rare; do not design for it first |

`lg` is the dominant breakpoint (134 uses), then `sm` (60), `md` (41). Design
mobile-first and add a breakpoint only for a real layout change, not to nudge a
value.

### 2.5 Radius

Base token `--radius: 0.875rem`. The scale is semantic, not arbitrary; no
`rounded-[…px]` values.

| Shape | Class | Applies to |
|-------|-------|------------|
| Pill | `rounded-full` | Buttons, inputs, selects, badges, chips, tabs, filter pills, inline switches |
| Panel | `rounded-2xl` | Cards, record cards, list/table containers, sheets, empty and error states, date popover, topbar |
| Shell | `rounded-3xl` | Dialogs, floating sidebar, outer editor shells and rails |
| Nested | `rounded-lg` | Notices, inline alerts, nested wells |
| Small | `rounded-xl` | Icon wells inside record cards, full-row switch controls |

Menu rows and popover actions are `rounded-full`, matching the pill controls
they belong to. The primitives are authoritative when a legacy screen differs.
Do not mix two radii on one surface family.

### 2.6 Elevation

Four layered shadows, defined once in `app/globals.css:113-123` (light) and
overridden in dark mode. Each combines a tight contact shadow with a soft
ambient one; never substitute a flat border.

| Token | Intent |
|-------|--------|
| `shadow-field` | Inputs, selects, textareas, outline buttons |
| `shadow-card` | Cards, record cards, tab tracks |
| `shadow-raised` | Hover lift on a record card |
| `shadow-pop` | Dialogs, sheets, popovers, menus, command search |
| `shadow-button` | Primary and active pill surfaces |

Cards also use `ring-1 ring-foreground/10` for definition on light surfaces;
dark mode relies on the surface step and shadow. Separation must remain visible
with shadows disabled (forced-colors and high-contrast users).

### 2.7 Motion

Motion explains continuity and confirms action. It never delays reading.

| Motion | Duration / spring | File |
|--------|-------------------|------|
| Button press | `scale(0.98)`, 150ms | `components/ui/button.tsx:6` |
| Hover colour / shadow | 150–200ms | Buttons, record cards |
| Sliding tab indicator | Spring, `bounce: 0`, 0.45s | `components/shared/tab-indicator.tsx` |
| Filter pill highlight | Spring, stiffness 240, damping 30 | `components/shared/filter-pill.tsx:40-42` |
| Page entrance | 500ms, `cubic-bezier(0.22, 1, 0.36, 1)`, opacity + 14px rise + 0.995 scale | `components/shared/page-transition.tsx` |
| List reorder | 200ms, opacity + 8px | `components/shared/animated-list.tsx` |
| Dashboard reveal | 700ms staggered rise | `app/globals.css:299-333` |
| Skeleton shimmer | 1.4s loop | `app/globals.css:251-275` |

Rules:

- Routine transitions stay 150–250ms. The page entrance and dashboard reveal
  are the only longer motions.
- Never animate layout on hover (no growing cards, no moving text).
- Every animated component checks `useReducedMotion`; reduced mode sets
  durations to 0 or disables the animation. The skeleton shimmer and reveal
  stagger are disabled under `prefers-reduced-motion`.
- Do not add a page-load animation per section; one page entrance is enough.

### 2.8 Iconography

Lucide only, sized through the component, never through a wrapper hack.

| Context | Size |
|---------|------|
| Default button / field icon | 18px |
| Small button, menu item, chip | 16px |
| Large button, page action | 20px |
| Empty/error icon well | 20px inside a 44px `rounded-2xl` well |
| State dot | 6px (`size-1.5`) |

- Decorative icons are `aria-hidden="true"`; icon-only buttons need an
  `aria-label` (or visible text).
- One icon per action. Do not decorate headings or rows with unrelated icons.
- An icon never replaces a text label for a destructive action.

---

## 3. Components

Inventory and contract for the shared library. Screens compose these; new
one-off variants belong here first.

| Component | File | Status |
|-----------|------|--------|
| Button | `components/ui/button.tsx` | Stable |
| Input / Textarea / Select | `components/ui/{input,textarea,select}.tsx` | Stable |
| Card | `components/ui/card.tsx` | Stable |
| Table | `components/ui/table.tsx` | Stable |
| Badge / Chip / StatusBadge | `components/ui/badge.tsx`, `components/shared/{chip,status-badge}.tsx` | Stable |
| Tabs / FilterPill | `components/shared/{view-tabs,filter-pill}.tsx` | Stable |
| Dialog / Sheet | `components/ui/{dialog,sheet}.tsx` | Stable |
| ConfirmDialog | `components/shared/confirm-dialog.tsx` | Stable |
| InlineAlert / ErrorState / EmptyState | `components/shared/*` | Stable |
| Loading skeletons | `components/shared/page-skeleton.tsx` | Stable |
| Toast | `components/providers/toast-provider.tsx` | Stable |
| Sidebar / Topbar | `components/layout/*` | Stable |
| DatePicker / Switch | `components/shared/{date-picker,switch-control}.tsx` | Stable |

### 3.1 Buttons

`15px`, medium, pill, height 44px by default. Variants: `default` (navy
primary depth), `outline`, `secondary`, `ghost`, `destructive`, `success`,
`warning`, `info`, `link`. Sizes: `xs` 32, `sm` 36, `default` 44, `lg` 48,
`icon` 44, plus `icon-xs/sm/lg`.

- One primary button per view. Secondary and ghost actions sit beside it.
- Destructive uses the tinted red variant, never the solid primary style.
- Loading keeps the button width stable and swaps the label for a progress
  label ("Saving…", "Working…"); disable it while pending.
- `aria-invalid` is honoured for buttons inside invalid forms.
- Focus: 3px `ring-ring/40` plus a ring-coloured border. Never remove it.

### 3.2 Form fields

| Control | Spec |
|---------|------|
| Input | 44px, pill, `bg-card`, `shadow-field`, 15px, placeholder muted |
| Select | 44px default / 36px small, pill, same surface treatment; Base UI, never native `<select>` |
| Textarea | `min-h-24`, `rounded-2xl`, 15px, relaxed line height |
| Label | 14px, medium, `htmlFor` bound; required marker in `FieldFrame` |
| Help / error | 14px under the control, wired with `aria-describedby` |
| Switch | `h-7 w-12`, thumb 20px, field-supplied on/off label beside it or at the row's end, `role="switch"` |
| Choice | One tile per option (`rounded-xl`, icon plus label); the selected tile is primary-filled and its permissions list under the group in a `bg-muted/50` well |

- Every input is labelled. Placeholder is not a label.
- Invalid: destructive border plus a 3px destructive-tinted ring; the message
  is `role="alert"`.
- Disabled: 50% opacity, no pointer events, still readable.
- Fields that need a custom control go through
  `features/content/field-renderer.tsx`; do not hand-build a variant on one
  screen.
- The editor label sits beside the field above 42rem of **container** width and
  stacks below (`FieldGroupForm` uses a container query, not the viewport).
- Max length and publish-required markers come from `FieldFrame`; do not
  reimplement the counter.

### 3.3 Cards and record cards

`Card` is a `rounded-2xl` white surface with a subtle ring, 16px internal
spacing, and a footer separated by a rule. `RecordCard` adds a state-tinted top
wash, a 40px icon well, a linked 17px title, two-line meta and a footer for
real actions.

- Cards contain grouped data or a control surface that needs containment. Open
  lists use headings, rules and whitespace instead.
- Never nest cards. A nested well uses `rounded-lg` and a muted fill.
- The whole card is not a link when the footer holds buttons; the title is the
  link.
- Hover lifts the shadow (`shadow-card` → `shadow-raised`); it does not move the
  card.

### 3.4 Tables

15px body, 14px semibold muted heads, 48px header, `px-4 py-4` cells, row rule,
hover fill, horizontal scroll container. Rows are not cards.

- The first column identifies the record and links to its editor.
- Status is a `StatusBadge`, not coloured text alone.
- A numeric column is right-aligned and uses `tabular-nums`; dates use the
  shared formatter.
- Long text truncates with a title or opens the detail sheet; the table never
  forces a horizontal page scroll.
- Empty results render `EmptyState`, not an empty `<tbody>`.

### 3.5 Status indicators

`StatusBadge`, `Chip` and the tone helpers are the only way to show state.
Each is a pill with a tinted surface, readable text and an optional 6px dot.
State labels: Draft (violet), In review (amber), Published (green), Unpublished
changes (blue), Archived (neutral). Approve is blue, submit-for-review amber,
delete red, save navy.

Never encode state with colour alone, and never reuse a state colour for an
unrelated decoration.

### 3.5.1 Content lifecycle

A version is only `draft` or `in_review`; `published` and
`unpublished_changes` are derived from the draft/published version pointers, not
stored (`lib/content-state.ts`, [ADR 0005](../adr/0005-derived-content-state.md)).
The diagram shows the states the UI labels and the transitions staff can take.

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> InReview: submit for review
    InReview --> Draft: withdraw or edit
    Draft --> Published: publish, approval gate
    InReview --> Published: publish, approval gate
    Published --> UnpublishedChanges: edit a published record
    UnpublishedChanges --> Published: publish
    Published --> [*]: unpublish
```

The publish transition is gated: projects and proof items need an active,
unexpired approval for the exact version; legal pages need approval by a
different Admin. A blocked publish returns `409 approval_required` or
`409 approval_expired`, which `describeApiError` renders as the next action.

### 3.6 Navigation: sidebar, tabs, filter pills

- Sidebar items are role-filtered by `navForRole`; hiding an item is
  convenience, never permission (`config/navigation.ts`).
- The active item uses the sliding pill (`TabIndicator`) and a primary icon;
  the pending selection is shown while navigation resolves.
- `ViewTabs`: pill track on a card surface, roving tabindex, `ArrowLeft` /
  `ArrowRight` wrap, `aria-selected`, `aria-controls`, counts in a fixed-width
  slot so labels never shift.
- `FilterPill`: same visual language as tabs, `aria-pressed`, shared sliding
  highlight. Filter and view never look like two different systems.
- Desktop editor subtabs live in a vertical rail; below `lg` they become a
  horizontal scroll strip. The tab itself never reflows for an unsaved marker.

### 3.7 Overlays

| Overlay | Spec | Use |
|---------|------|-----|
| Dialog | `max-w-lg`, `rounded-3xl`, 24px padding, `shadow-pop`, 200ms scale/fade | Yes/no decision, short create (≤5 fields) |
| ConfirmDialog | `max-w-md`, initial focus on the confirm button, pending blocks close | Destructive or irreversible action |
| Sheet | Side panel inset 12px, `rounded-2xl`, `max-w-sm` on desktop | Reading a record, filters |
| Popover / menu | `rounded-2xl`, `shadow-pop` | Select, date picker, row actions |
| Command search | Dialog with `sr-only` title | Global search |

- Do not put a full form in a dialog. Editing a long record uses a page.
- Confirm labels name the consequence ("Delete project", "Revoke approval"),
  not "OK". Cancel sits first in the footer, the confirm button receives
  initial focus, and the pending state cannot be dismissed.
- Escape closes; focus returns to the trigger.

### 3.8 Feedback and states

| State | Treatment |
|-------|-----------|
| Inline error | `InlineAlert` danger: tinted red, `role="alert"`, 14px |
| Inline status | `InlineAlert` success/warning/info/neutral, `role="status"` |
| Page error | `ErrorState`: card, icon well, 20px title, 54ch copy, reference, actions, `role="alert"` |
| Empty | `EmptyState`: dashed `rounded-2xl` panel, icon well, title, 46ch copy, one action |
| Loading | Real chrome plus skeletons; `LoadingPage` is `role="status"` with an `sr-only` label |
| Toast | Sonner, top-centre, system theme, rich colours; never the only record of a failure |
| Expiry | `ExpiryMeter`: days-left text plus a 4px bar, warning ≤30 days, lapsed neutral |

Skeletons mirror the final layout (header, tabs, rows) and only cover data
regions. Do not skeleton the page frame, the sidebar or static copy.

---

## 4. Interaction patterns

Which surface a task gets is a rule, not a preference. The default view of every
screen is an index (table or card grid); reading uses a sheet, editing uses a
page, and a dialog is only for a yes/no decision or a create of five fields or
fewer.

```mermaid
flowchart TD
    Q{"What is the task?"}
    Q -->|"read a record / quick action"| Sheet["Sheet, list stays behind"]
    Q -->|"edit more than 5 fields, or Markdown/media"| Page["Dedicated editor page"]
    Q -->|"yes/no, or create 5 fields or fewer"| Dialog["Dialog"]
    Q -->|"toggle, reorder, filter, select"| Inline["Inline, no surface"]
    Q -->|"move to another screen"| Link["Link in the same tab"]
```

### 4.1 Index → detail

A collection screen opens on tabs (All / Draft / In review / Published) and a
searchable, filterable table or card grid. Counts live inside each tab in a
fixed slot. Selecting a record opens a sheet for reading; editing a long record
navigates to a dedicated editor route. A create action opens a short dialog
only when it has five fields or fewer.

### 4.2 Editor

A dedicated editor route fills the available height. The form scrolls inside
its card; version history sits in the left panel on desktop. Each section owns
one form with `Save changes` and `Discard` at the top, beside the title and
description. The updated-by line sits under the description, with history
revealed on hover or focus. Unsaved changes use a reserved slot or an
absolutely positioned marker so the tab never reflows.

### 4.3 Forms that span records

A field pointing at records owned by another screen (services, projects, proof,
media) carries an inline `Manage in …` link (`SourceLink`), not a second copy of
the records. Multi-record fields open the shared searchable record picker
(`features/content/record-picker-dialog.tsx`): search, group filter pills,
checkbox rows, footer count. Single-record fields reuse it in single-select
mode.

### 4.4 Pagination

Cursor-based "Load more" is the pattern for enquiries, media and audit. The
button keeps its label stable while loading ("Loading…"); append, never replace
the loaded set. Filtering or searching resets the cursor. There are no numbered
pages and no infinite scroll.

### 4.5 Destructive actions

1. The trigger is the tinted destructive button, never primary.
2. The dialog names the record and the consequence.
3. The confirm button repeats the consequence and receives initial focus
   (`ConfirmDialog` `initialFocus`); the label must therefore be readable on
   its own.
4. While pending, the dialog cannot close and both buttons are disabled.
5. Success is a toast and a refreshed list; failure keeps the dialog and shows
   the mapped API error.

### 4.6 Permission-aware UI

`requireRole("admin")` and `navForRole` decide what is shown, but every server
action and route handler re-checks. Hidden links and disabled buttons are never
treated as security. Editor-visible read-only states say "Read only" in words,
not just in lowered opacity.

---

## 5. Accessibility

Target: **WCAG 2.2 AA**, verified per component. This section is the acceptance
criteria, not advice.

### 5.1 Requirements

- **Landmarks and headings.** One `<h1>` per page (`PageHeader`), content inside
  the `<main>` provided by `SidebarInset`. Do not skip heading levels.
- **Labels.** Every input has a programmatic label. Grouped controls use a
  fieldset/legend or `aria-labelledby`. Help and errors are connected with
  `aria-describedby`.
- **Focus.** Visible 3px focus ring on every interactive element, including
  links inside cards. Focus order follows visual order. Dialogs trap focus and
  restore it on close.
- **Keyboard.** All actions reachable without a pointer. `/` or `Shift+K`
  focuses page search; `Shift+D` toggles theme; `/` is ignored while an input,
  textarea, select or contenteditable has focus. Tabs support arrow keys.
- **Announcements.** Errors use `role="alert"`; status changes use
  `role="status"` / `aria-live="polite"`. Toasts are supplementary.
- **Colour.** Never the sole carrier of meaning. State labels pair a dot with
  text. Verify 4.5:1 text and 3:1 non-text contrast in both themes.
- **Target size.** Primary controls are 44px. Small controls are at least 24px
  and spaced so a 24px target circle does not overlap a neighbour (WCAG 2.2
  §2.5.8).
- **Motion.** Every animation honours `prefers-reduced-motion`; no parallax,
  autoplay video or decorative looping motion.
- **Reflow and zoom.** Usable at 320 CSS px and 400% zoom without horizontal
  page scrolling. Tables scroll inside their own container.
- **Forms.** Errors are announced, described and placed next to the field.
  Required uses the native `required` attribute plus a visual asterisk;
  publish-required uses visible text.
- **Timeouts.** The 12-hour idle expiry is explained on the login screen; warn
  before discarding unsaved work.

### 5.2 Manual check before shipping

1. Tab through the screen: every stop visible, logical, nothing trapped.
2. Run the page at 320px, 768px, 1024px and 1440px with 200% text.
3. Toggle dark mode and re-check contrast and focus.
4. Enable reduced motion and confirm no entrance, slide or shimmer remains.
5. Submit each form empty and with a server error; confirm messages are
   announced.
6. Use the screen with the pointer removed.

---

## 6. Content design

- British English, sentence case, no exclamation marks (`AGENTS.md`).
- Actions are verb-first: "Save changes", "Submit for review", "Publish",
  "Delete project". The button label describes the result.
- Pending labels use an ellipsis: "Saving…", "Working…", "Loading…".
- Dates: `3 Dec 2026`, `3 Dec 2026, 14:05`, compact `3 Dec, 14:05`, all
  `en-GB` and `Europe/London` (`lib/time.ts`). A missing value is `—`.
- Numbers that align in a column use `tabular-nums`.
- Empty states say what is missing and the one next action; they do not blame
  the user.
- API errors are mapped by `describeApiError` into a title, description and next
  action. Do not surface a status code or raw backend message as the only copy.
- Destructive copy names the record and the consequence; no "Are you sure?".
- Use the staff's domain words — record, section, service, proof, enquiry — and
  do not introduce developer terms or internal API vocabulary into the UI.

---

## 7. Component contract

Every interactive component must define these states before it is considered
done:

| State | Requirement |
|-------|-------------|
| Default | Resting surface and text |
| Hover | Visible but not moving; pointer devices only |
| Focus-visible | 3px ring, keyboard only |
| Active/pressed | Subtle scale or fill change |
| Disabled | 50% opacity, no pointer events, readable |
| Pending | Stable width, progress label, blocked repeat submit |
| Invalid | Destructive border, ring and announced message |
| Empty | Purpose-built empty state, not a blank region |
| Error | Recoverable message with the next action |
| Reduced motion | No non-essential animation |

Structural requirements: named export, `data-slot`, props typed from the
primitive, `className` merged with `cn()`, no `any`, no `@ts-ignore`, no
`eslint-disable` to hide a real error.

---

## 8. Governance

### 8.1 Changing the system

| Change | Process |
|--------|---------|
| New screen using existing components | No design review; follow this file |
| New variant of an existing component | Add it to the primitive with a documented prop, then list it here |
| New shared component | Check Base UI and `components/shared` first; add keyboard, focus, disabled, pending and reduced-motion states |
| Token, brand colour or type change | Ask first (owner approval per `AGENTS.md`); update both themes and re-check contrast |
| New dependency for UI | Ask first; no Radix alongside Base UI |
| Deprecating a pattern | Remove the last use, delete the component, note it in the changelog |

### 8.2 PR checklist

- [ ] Uses tokens and primitives, no raw hex, no arbitrary radius, no inline style.
- [ ] Server Component by default; `"use client"` only at the interaction boundary.
- [ ] One primary action; destructive action is tinted red and confirmed.
- [ ] Empty, loading, error and read-only states exist.
- [ ] Keyboard, focus, labels, announcements and reduced motion verified.
- [ ] Light and dark themes checked at 320px and 1440px.
- [ ] Copy is British English, sentence case, no exclamation marks.
- [ ] `typecheck`, `lint`, `format` clean; tests updated where behaviour changed.

### 8.3 Anti-patterns

- A public-site hero, animation or layout copied into the admin.
- A full form inside a dialog; a list that opens on a form.
- Native `<select>`, Radix primitives, a `tailwind.config.*` file.
- Navy or green painted as a large surface; green behind white text.
- Status shown only by colour; a hidden button treated as permission.
- Cards nested in cards; arbitrary radii; hard-coded hex.
- A skeleton that does not match the final layout, or a spinner instead of one.
- Motion that moves content on hover or ignores reduced-motion.

### 8.4 Known deviations

These are real differences between the written rule and the current code. Keep
them visible; fix them deliberately rather than copying them.

| Deviation | Where | Guidance |
|-----------|-------|----------|
| 12px tertiary text under the 14px floor | Counters, kbd labels, command-palette groups, enquiry metadata, compact version tags | Existing exception; prefer 14px for anything new |
| Destructive dialog focuses the confirm button | `components/shared/confirm-dialog.tsx:54` | Higher-risk than focusing Cancel; change `initialFocus` only with owner agreement |
| Literal hex gradients for `toneDeep` | `lib/tone.ts:80-87` | The one allowed exception; do not extend it to new surfaces |
| Required marker is a visual asterisk (`aria-hidden`) | `features/content/field-frame.tsx:43-57` | The native `required` attribute is what carries the state; never drop it |

---

## 9. File map

| Concern | File |
|---------|------|
| Tokens, themes, shadows, motion keyframes | `app/globals.css` |
| Font loading, theme bootstrap | `app/layout.tsx`, `components/shared/theme-boot.tsx` |
| Tone roles | `lib/tone.ts` |
| Primitives | `components/ui/*` |
| Composed patterns | `components/shared/*` |
| Shell | `components/layout/*`, `components/ui/sidebar.tsx` |
| Field rendering | `features/content/field-frame.tsx`, `field-group-form.tsx`, `field-renderer.tsx` |
| Content state model | `lib/content-state.ts`, `lib/types/content.ts` |
| Dates | `lib/time.ts` |
| Error copy | `lib/api/errors.ts` |

---

## 10. Changelog

| Date | Change |
|------|--------|
| 17 Dec 2026 | Documented the `choice` field control and the field-supplied switch labels (§3.2). |
| 11 Dec 2026 | Added the content-lifecycle state diagram (§3.5.1) and the surface-selection flow (§4); linked derived state to ADR 0005. |
| 8 Dec 2026 | First issue, verified against `744bf3f`: tokens, primitives, shell, states, accessibility and governance. |
