# Admin UI terminology — backend-aligned, staff-friendly word list

Status: proposed · Scope: user-facing copy in `admin/` (labels, headings, buttons, tabs, filters, dialogs, toasts, empty/loading/error states and accessibility text).

The backend contract is the source of truth for **what exists and how it behaves** — domain objects, states, permissions and field meanings. It is **not** a source of UI wording: many backend names are schema identifiers, enum values or implementation vocabulary that staff should never see.

Reference documents:

- `Backend/docs/api.md` — endpoint catalogue, workflow terms, audit action vocabulary.
- `Backend/docs/openapi.yaml` — schemas, enums and field names.
- `Backend/docs/schema.md` — table, identity and relationship names.
- `admin/docs/design/DESIGN.MD` — British English, sentence case, no exclamation marks, staff domain words, no developer/API vocabulary in normal UI.

## 1. Rules

1. **One concept, one visible word.** Filters, badges, headings, buttons, toasts, dialogs, empty states and loading skeletons use the same term.
2. **Align meaning, not spelling.** The UI term must map to the backend concept, but it may differ when the backend term is technical, abbreviated, ambiguous or schema-oriented. Every intentional translation is recorded in this file.
3. **Use the backend term only when it is already good staff language.** Words like *Draft*, *In review*, *Published*, *New*, *In progress*, *Closed*, *Category*, *Invite* and *Version* are natural and should be kept. Names like `ContentItem`, `proof-items`, `AdminUser`, `mfa_enrolled_at` or `consent_notice_version_label` are not UI words.
4. **Do not rename wire fields or enums to match the UI.** Change the UI label mapping instead. API identifiers appear only in an explicitly labelled technical detail view (for example, optional raw audit metadata).
5. **The record noun matches the domain object, not the table name.** Use the staff-facing name for the object (`Service`, `Project`, `Proof figure`, `Client logo`, `FAQ`, `Legal page`), not a generic synonym or raw collection key. "Record" remains the generic staff word for any content item.
6. **Do not hide meaning behind invented synonyms.** Prefer the plain domain word (`Client approval`, `Evidence`, `Approved by`) over internal or vague alternatives (`Permission`, `Client contact`). Consistency is not a reason to introduce unexplained jargon.
7. **British English, sentence case, no exclamation marks.** Pending labels use `…` (U+2026), not `...`.
8. **No developer vocabulary in staff copy.** No `seed`, `sanitizer`, `UUID`, `API`, `CMS`, raw snake_case types, error codes or raw action codes outside an explicitly labelled technical detail.

## 2. Technical backend terms: translate, do not copy

The backend is allowed to use technical names. The admin UI is not. Map these to staff wording:

| Backend technical term | Why it is not UI wording | UI treatment |
|---|---|---|
| `ContentItem`, `ContentItemSummary`, `ContentItemDetail` | Schema/type names | **Record**, or the screen's domain noun (Project, Service, FAQ, Legal page) |
| `draft_state` (`draft`, `in_review`), `draft_version_id`, `published_version_id`, query `status=unpublished` | Wire fields and snake_case values | **Draft**, **In review**, **Published**, **Unpublished changes** |
| `service-categories`, `service_category_id` | Collection key and foreign-key field | **Category** (screen and collection); **Service category** only as a clarifying field label |
| `proof-items`, `kind: figure/testimonial/logo`, `ProofFigure`, `ClientLogo` | Collection/type names | **Proof**; **proof figure**, **testimonial**, **client logo** |
| `approvals`, `approved_by`, `approved_on`, `expires_on`, `evidence_media_id`, `active`, `revoked_at` | Schema fields and status codes | **Client approval**, **Approved by**, **Approved on**, **Expires**, **Evidence**, **Active**, **Revoked** |
| `approval_required`, `approval_expired`, `validation_error`, `category_in_use`, `media_in_use`, `mfa_required` | API error codes | Map through `describeApiError` to a title, description and next action; never show the raw code as the only copy |
| `mfa_enrolled_at`, `mfa_required`, `TOTP`, `/admin/users/{id}/mfa/reset` | Auth implementation vocabulary | **Two-step verification** in explanatory copy; **2FA** in compact controls; **authenticator app** for the device/app |
| `legal-pages`, `LegalPage`, `LegalPageKey`, `approver_id`, `approved_at`, keys `privacy/cookies/terms/accessibility` | Collection/model and keys | **Legal pages**, **Two-person approval**, and the page titles **Privacy notice**, **Cookie information**, **Terms of use**, **Accessibility statement** |
| `AdminUser`, `User`, `Invite`, `AdminInvite`, `pending/accepted/expired/revoked` | Schema names and enum values | **Users** screen, **staff member**, **invite**, **Pending / Accepted / Expired / Revoked** |
| `EnquiryStatus`, `first_replied_at`, `consent_notice_version_label` | Schema fields | **New / In progress / Closed**, **First replied**, **Privacy notice** |
| `AuditEntry`, `action`, `entity_type`, `entity_id`, `changes` JSON, action codes such as `content.publish` | Audit internals | Human action labels (see §5), resolved entity labels, **Entity ID**, readable changes; raw values only behind **Technical details** |
| `UUID`, `API`, `CMS`, `sanitizer`, `seed`, environment variable names | Implementation detail | **ID**, **admin panel**, plain behaviour descriptions; never expose in normal copy |

## 3. Canonical glossary

The backend column is for traceability only. The **Use in UI** column is the visible wording.

| Concept | Backend / API model (reference) | Current UI variants | Use in UI | Decision |
|---|---|---|---|---|
| Content record | `ContentItem`, `/admin/content/{collection}/{id}` | record, item | **Record** | Keep "record" as the generic staff noun (DESIGN.MD). |
| Draft | `draft_state: "draft"` | Draft, Working copy (version badge) | **Draft** | Replace "Working copy" in version history. |
| In review | `draft_state: "in_review"`; `POST …/submit` | In review, submitted items | **In review** | Replace "submitted items" with "items in review". Keep button "Submit for review". |
| Published | `published_version_id` / `published` | Published, Live (version badge), Live content, live version, live public media | **Published** | Use "Published" for content state and versions. In help copy say "public media" / "public image". Dashboard count of content with a published version: **Content on the site** (not "Live content"). |
| Unpublished changes | list filter `status=unpublished`; derived by `lib/content-state.ts` | Unpublished changes, Newer draft than the live version | **Unpublished changes** | Keep the derived UI label; map to backend `unpublished`. |
| Version number | `version_number`, `/versions` | Version N (history), Revision N (editor footer) | **Version N** | Replace "Revision N" in the editor footer; keep "Version history". |
| Service category | collection `service-categories`; `service_category_id`; public `category`; `ServiceGroup` is a public response shape | Category, Service category, Service group | **Category**; **Service category** only as the Project field label | Remove "Service group" from UI. Backend `ServiceGroup` is "a published category with at least one published service", not a separate admin object. |
| Proof screen | collection `proof-items` | Proof | **Proof** | Screen and navigation title. |
| Proof kinds | `kind`: `figure`, `testimonial`, `logo`; schemas `ProofFigure`, `Testimonial`, `ClientLogo` | Figures, Proof figures, Figure, Untitled figure; Testimonials; Logos, Client logos, Untitled logo | Tabs: **Proof figures**, **Testimonials**, **Client logos**; record nouns: **proof figure**, **testimonial**, **client logo** | Align tabs, create labels, untitled placeholders and delete/unpublish titles to these nouns. |
| Proof item | collection `proof-items`; backend prose "proof items" | Proof item | **Proof item** | API umbrella term: use only when the kind is unknown or mixed (Approvals, Media delete note). On the Proof screen use the named kind. |
| Client approval | `approvals`, `Approval`; `approved_by`, `approved_on`, `expires_on`, `evidence_media_id`, `active`, `revoked_at`; status filter `active` / `expired` / `revoked`; error `approval_required`, `approval_expired` | approval, permission, evidence (overlapping); Client contact / Approved by; State | **Client approval**; attachment **Evidence**; person **Approved by**; table column **Status** | Remove "permission" from this domain. "Permission" remains only for role capabilities (e.g. "Permissions"). Use `Approved by` everywhere. |
| Approval states | `active`; `revoked`; expired status / `approval_expired`; 30-day warning in UI | Active, Approved, Client approved; Lapsed; Expiring, Expiring soon; Needs approval, Needs client approval | **Needs approval** · **Expiring soon** · **Active** · **Expired** · **Revoked** | Use this exact set in filters, badges, cards, detail sheets and dashboard tiles. Replace "Lapsed/lapses" with "Expired/expires". |
| Legal pages | collection `legal-pages`; schema `LegalPage`; keys `privacy`, `cookies`, `terms`, `accessibility` | Legal pages, policies (sign-in); Cookie notice, Terms of service (search) | **Legal pages**; page names: **Privacy notice**, **Cookie information**, **Terms of use**, **Accessibility statement** | Replace sign-in "policies" with "legal pages". Match the hardcoded search titles to the published page titles / PRD names. |
| Legal-page approval | `POST /admin/legal-pages/{id}/approve`; `approver_id`, `approved_at`; approver must differ from author | Two-person approval, second Admin, different member of staff | **Two-person approval** | Explain it as: "A different Admin must approve the current draft." Keep the label "Two-person approval". |
| Staff member | `/admin/users`; schemas `User`, `AdminUser`; docs prose "staff member" | Users (screen), Staff (tab/copy), user (in prose) | Screen **Users**; person **staff member**; tab **Staff** | `/admin/users` is the technical resource name, not a reason to call a person a "user". Keep the existing Users screen label; use "staff member" in copy. If the screen is ever renamed Staff, change nav and title together. |
| Invite | `/admin/users/invites`; schemas `Invite`, `AdminInvite`; statuses `pending`, `accepted`, `expired`, `revoked` | Invite (noun), Invitation, Invitations | **Invite**; statuses **Pending**, **Accepted**, **Expired**, **Revoked** | Replace "invitation" with "invite" everywhere: "Invites last seven days", "Invite sent", "Resend the invite?". "Invite" as a verb stays. |
| Two-factor authentication | `mfa_enrolled_at`, `mfa_required`, `POST /admin/users/{id}/mfa/reset`, TOTP | Two-step verification, MFA, 2FA, authenticator | **Two-step verification** in explanatory copy; **2FA** in compact controls (table headers, chips, buttons, audit labels); **authenticator app** for the device/app | One full term and one documented short form. Keep MFA/TOTP in code and API field names only. |
| Media | `media`; `visibility: public` / `private`; `original_filename`, `alt_text`, `uploader`; docs term "private evidence" | Media, Media library, files, content (in toggle help) | **Media** / **media file**; **Public** / **Private**; **Evidence** only for an approval attachment | Fix the visibility toggle sentence to talk about a file, not "content". Say "site", not "website". |
| Enquiry | `enquiries`; `EnquiryStatus`: `New`, `In progress`, `Closed`; `EnquiryNote`; `first_replied_at`; `consent_notice_version_label` | Enquiries, messages, inbox; Notice | **Enquiries**; statuses **New / In progress / Closed**; **Internal notes**; **Privacy notice** | These enum values are already natural staff words, so keep them. Keep "Message" for the submitted body; replace "Notice" with "Privacy notice" and avoid "inbox" as a second name for Enquiries. |
| Admin panel (self-reference) | — | admin panel, the admin, the app, CMS, Content desk, UK CMS, Leafclutch Admin | **Admin panel** in functional copy; **Leafclutch Admin** for browser title | Remove competing self-names from normal UI. "UK CMS" → "Admin panel"; "the CMS" → "the admin panel"; "the app" → "the admin panel". |

## 4. Backend-to-UI state mapping

Backend values are shown here for mapping only; staff see the UI labels.

### Content lifecycle

The API stores only `draft_state` (`draft` or `in_review`) plus `draft_version_id` and `published_version_id`. The UI derives:

| Backend state | UI label |
|---|---|
| `draft_state = draft`, no published pointer | **Draft** |
| `draft_state = in_review`, no published pointer | **In review** |
| published pointer present, draft matches published | **Published** |
| published pointer present, draft differs | **Unpublished changes** |

Do not introduce a visible "Live" or "Working copy" state on top of this set.

### Approval state

| Backend / rule | UI label |
|---|---|
| No approval or `revoked_at` set | Needs approval |
| `active` and `expires_on` within 30 days | Expiring soon |
| `active` and outside the 30-day warning | Active |
| `expires_on` has passed | Expired |
| Revoked record displayed for history | Revoked |

### Enquiries and invites

- `EnquiryStatus` is already the visible set: **New**, **In progress**, **Closed**.
- Invite statuses: `pending` → **Pending**, `accepted` → **Accepted**, `expired` → **Expired**, `revoked` → **Revoked**.
- Roles: **Admin**, **Editor** (match the `UserRole` enum exactly).

## 5. Screen-by-screen update list

Backend names in backticks are traceability references; the bold text is the visible copy.

### Global shell, sign-in and empty states

- Search trigger and dialog: "Search anything in the app..." → **"Search anything in the admin panel…"**; "Search pages, sections and settings" → **"Search pages, collections and settings"**.
- Sidebar subtitle "UK CMS" → **"Admin panel"** (keep the brand wordmark "Leafclutch").
- Sign-in: "Draft, review and publish the pages, proof and policies…" → **"Draft, review and publish the pages, proof and legal pages…"**.
- Sign-in eyebrow "Content desk" → **"Leafclutch Admin"** (or remove the eyebrow if brand copy is not needed).
- Not-found and error states already say "admin panel"; keep.
- Sign-in misconfiguration copy exposes `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Replace with a deployment-safe message such as **"Authentication is not configured. Contact the site administrator."** and log the variable names server-side.
- Loading skeletons must use the same title/description as the screen they mirror. At minimum fix the dashboard description ("needs a decision today" → "needs attention today") and do not show "Dashboard" as the title when the loaded page title is "Welcome, …".

### Dashboard

- Review queue: "Drafts and submitted items." → **"Drafts and items in review."**; filter "Drafts" → **"Draft"** to match the filter label used on collection screens.
- Approvals tile: "Approvals expiring" → **"Approvals expiring soon"** (or keep the title short and use "Expiring soon" in the filter/state); "next lapses" → **"next expires"**; "nothing expiring" → **"Nothing expiring soon"**; "before they lapse" → **"before they expire"**.
- Stats tiles: "Live content" → **"Content on the site"**; "Edits not live yet" → **"Edits not published yet"**.
- "Content by section" / "By section" → **"Content by collection"** (matches `/admin/content/{collection}`) and description "Everything on the site, grouped by collection." The "All content" link currently goes to Page sections, so label it **"Page sections"** or point it to an actual all-content view.
- Activity tile link "Audit" → **"Audit log"** (matches nav and the Recently changed link).
- Staff & access: "Two-step coverage" → **"2FA coverage"**; "enrolled in 2FA" stays; "No pending invites." stays; "Invite people" stays (verb + invite noun).

### Approvals

- Screen title and nav: use **Approvals** as the screen name (description: "Client approvals…"); keep "Client approval" as the record name. Alternatively title the screen "Client approvals" everywhere including nav.
- Table headers: "State" → **"Status"**; "Client contact" → **"Approved by"**; keep **Evidence**, **Record**, **Days left**.
- Detail panel: section "Permission" → **"Approval"**; keep section "Evidence"; "The permission is stored privately…" → **"Evidence is stored privately and opens through a short-lived signed link."**
- Approval dialog:
  - label "Client contact" → **"Approved by"**;
  - placeholder "Who gave the permission" → **"Client representative who approved"**;
  - "The permission has no expiry." → **"This approval has no expiry."**;
  - "No private files yet. Upload the permission above." → **"No private files yet. Upload evidence above."**;
  - help "The signed permission or email, stored privately." → **"The signed approval or email, stored privately."**;
  - keep "Expires", "Approved on", "Expiry date", "Evidence".
- State chips and filters: **Needs approval**, **Expiring soon**, **Active**, **Expired**, **Revoked**. Replace "Lapsed" with "Expired"; "Expiring" with "Expiring soon".
- Projects cards and detail sheet: "Approved" / "Client approved" → **"Active"**; "Needs approval" / "Needs client approval" → **"Needs approval"**; tooltip "Record an active client approval first" → **"Record a client approval first"**.
- Empty copy: "Projects and proof items with a draft will appear here." stays (backend umbrella term is correct here).

### Version history and editors (all CollectionScreen/FAQ/Sections/Media/USERS consumers)

- Version badge "Live" → **"Published"**; "Working copy" → **"Draft"**.
- Copy "Only versions older than the live version can be restored." → **"Only versions older than the published version can be restored."**
- Editor footer "Revision N · …" → **"Version N · …"**.
- FAQ state description "Newer draft than the live version" → **"Newer draft than the published version"**.
- Field help: "live public media" → **"public media"**; "A live public image" → **"A public image"**.
- Unpublish/delete confirm labels: use the same pattern on every screen — **"Unpublish {record}"** and **"Delete {record}"** (for example "Unpublish project", "Delete project", "Unpublish service", "Delete service", "Unpublish FAQ", "Delete FAQ", "Delete media file", "Delete enquiry"). Action buttons in menus can stay short verbs.

### Proof

- Tabs: **Proof figures**, **Testimonials**, **Client logos** (replace "Figures" and "Logos").
- Singular labels and create actions: **proof figure** / **New proof figure**, **testimonial** / **New testimonial**, **client logo** / **New client logo**.
- Untitled placeholders: **Untitled proof figure**, **Untitled testimonial**, **Untitled client logo**.
- Field group titles: "Figure" → **"Proof figure"**; keep **"Client logo"** and **"Testimonial"**.
- Search results and content-kind definitions use **Proof figure**, **Testimonial**, **Client logo** (no "Proof figures" vs "Figures" vs "Logos" drift).
- Keep **Proof item** only in Approvals/Media copy where the kind is not known.

### Services and categories

- Remove **Service group** everywhere. Section editor copy becomes: **"Categories and services come from the Services screen. Only published categories and services appear."**
- Keep **Categories** on the Services screen and in the Categories dialog.
- Project field label: **"Service category"** is allowed there for clarity; help text says **"category"**.
- Service editor copy: "No category yet" stays; "In the … category" stays.
- Content-kind label/plural: **Category** / **Categories** (backend collection `service-categories`).
- Services description "The capabilities the site offers…" → **"The services the site offers, with the category each one belongs to."** (use "service", not "capability").

### FAQs

Backend collection is `faqs`, schema is `FAQ`, with fields `question` and `answer`. Use **FAQ** for the record; keep **Question** and **Answer** as field labels.

- "New question" → **"New FAQ"** (header action and empty state).
- "Search questions" → **"Search FAQs"**.
- Count "N questions" → **"N FAQs"**.
- "No FAQs yet" stays; "Add the first question…" → **"Add the first FAQ…"**.
- "Untitled FAQ" stays.
- "Try another word, or clear the search and state filter." → **"Try another word, or clear the search and status filter."** Use "status filter" everywhere (backend query parameter is `status`).
- Keep toasts/dialogs as **FAQ created / FAQ saved / Delete this FAQ? / Unpublish this FAQ?** and "Your changes to this FAQ have not been saved."

### Legal pages

- Replace **policies** with **Legal pages** in sign-in copy.
- Search child titles: **Privacy notice**, **Cookie information**, **Terms of use**, **Accessibility statement** — or derive them from the published legal page titles rather than hardcoding different names.
- Legal editor copy:
  - "The path and key are set at seed." → **"One of the four fixed legal pages. Its address is fixed and cannot be changed."**
  - "Markdown. The public site renders it through a sanitizer." → **"Basic Markdown. The public site displays the formatted text."**
- Standardise approval wording: label **Two-person approval**; help **"A different Admin must approve the current draft before it can be published. Approval creates a new version, so it must be approved again after further edits."**

### Users, invites and two-step verification

- Screen title/nav: **Users** (matches `/admin/users`). Copy uses **staff member**.
- Description: "Staff accounts, their access, and pending invitations." → **"Staff accounts, their access and pending invites."**
- Tabs: **Staff**, **Invites**. Column **Invitee** stays.
- Replace noun "invitation" with **invite** everywhere:
  - "They receive a link to set a password. The invitation expires after seven days." → **"They receive a link to set a password. The invite expires after seven days."**
  - Toasts: **"Sending invite…"**, **"Invite sent to …"**, **"Resending invite…"**, **"Revoking invite…"**, **"The invite was sent to … again."**, **"The invite to … was revoked."**
  - Confirm dialogs: **"Resend the invite?"**, **"Revoke the invite?"**, descriptions use "invite".
  - Invite notice screen: **Invite link incomplete**, **Invite not valid**, **Invite expired**, **Invite already accepted**, **Invite service unavailable**; "Invites last seven days…".
  - Accept-invite metadata/title: **"Accept invite"**.
- Two-step verification / 2FA:
  - Full term **Two-step verification** stays in explanatory copy (sign-in footer, verification dialog, setup errors).
  - Compact controls use **2FA**: table header **2FA**, row action and button **Reset 2FA**, confirm **"Reset 2FA?"**, toast **"Resetting 2FA…"**, dashboard **"2FA coverage"** / **"enrolled in 2FA"**, audit labels **"2FA set up"** / **"2FA reset"**.
  - Chips: use **Enrolled** / **Not enrolled** in both the table and the detail sheet (replace "MFA on / MFA off").
  - Disabled row action label: **Not enrolled** (replace "No authenticator enrolled" where it is a status; keep "Add this account to your authenticator app" where referring to the app).
  - Security description: "…a 2FA reset makes the staff member set it up again."
- Password reset copy: keep **"Send password reset"** / **"Send a password reset?"**; it matches the endpoint.

### Media

- Visibility toggle sentence: "The content will be visible on the website." →
  - public: **"The file will be visible on the public site."**
  - private: **"The file will be private and hidden from the public site."**
- Use **site** rather than **website** in field help and descriptions.
- Replace "live public media" / "live public image" with **"public media"** / **"public image"**.
- Keep **Visibility: Public / Private**, **Filename**, **Alt text**, **Dimensions**, **Evidence** only where it means approval evidence.

### Enquiries

- Title, description and status labels already match the backend; keep **Enquiries** and **New / In progress / Closed**.
- Detail row "Notice" → **"Privacy notice"** (backend field `consent_notice_version_label`).
- Dashboard description "How the inbox is moving." → **"How enquiries are moving."**
- Use **message** only for the visitor's message body (`DetailSection title="Message"`), not as a second name for an enquiry.

### Audit log

The backend audit vocabulary is append-only and documented in `Backend/docs/api.md` §4.11. Keep raw values in the API and in any optional technical-detail panel; map them to staff wording in the table, filters and detail sheet.

- Screen copy: "Actions taken in the CMS are recorded here." → **"Actions taken in the admin panel are recorded here."**
- Controls and labels:
  - "Entity" stays; "Entity id" → **"Entity ID"**; remove "(UUID)" and the visible **UUID** pill label — use **"ID"** / **"Search by entity ID"**.
  - "Open entity" / "Open entry" → **"Open details"** (one label for the row and detail actions).
  - "Changes" → **"Changes"** with readable field labels; if raw JSON is kept for admins, put it behind **"Technical details"**.
- Action labels (from `Backend/docs/api.md` §4.11):

| Backend action | UI label |
|---|---|
| `auth.sign_in` | Signed in |
| `auth.sign_in_failed` | Failed sign-in |
| `auth.sign_out` | Signed out |
| `auth.invite` | Invite sent |
| `auth.invite_accept` | Invite accepted |
| `auth.password_reset` | Password reset requested |
| `auth.mfa_enrolled` | 2FA set up |
| `auth.mfa_reset` | 2FA reset |
| `user.role_change` | Role changed |
| `user.disable` | Account disabled |
| `user.enable` | Account enabled |
| `content.create` | Record created |
| `content.draft` | Draft saved |
| `content.submit` | Sent for review |
| `content.publish` | Published |
| `content.unpublish` | Unpublished |
| `content.rollback` | Version restored |
| `content.delete` | Record deleted |
| `content.order` | Order changed |
| `approval.record` | Client approval recorded |
| `approval.revoke` | Client approval revoked |
| `legal.approve` | Legal page approved |
| `product.approve` | Product approved |
| `media.upload` | Media uploaded |
| `media.update` | Media updated |
| `media.delete` | Media deleted |
| `enquiry.status` | Enquiry status changed |
| `enquiry.note` | Enquiry note added |
| `enquiry.export` | Enquiries exported |
| `enquiry.delete` | Enquiry deleted |

Unknown/new backend actions: title-case the last segment (`content.something` → "Content something") rather than showing the raw dotted code.

- Entity labels:

| Backend `entity_type` key | UI label |
|---|---|
| `page_section` | Page section |
| `service` | Service |
| `service_category` | Category |
| `project` | Project |
| `proof_item` | Proof item |
| `faq` | FAQ |
| `legal_page` | Legal page |
| `site_settings` | Site settings |
| `media` | Media file |
| `enquiry` | Enquiry |
| `user` | Staff member |
| `invite` | Invite |
| `approval` | Client approval |

Use a title-case fallback for any new snake_case value rather than rendering lowercase underscores.

## 6. Quick replacement checklist

- [ ] `Service group` → `Category` / `Categories`
- [ ] `Lapsed` / `lapses` → `Expired` / `expires`
- [ ] `Permission` (approval copy) → `Approval` or `Evidence`
- [ ] `Client contact` → `Approved by`
- [ ] `Approved` / `Client approved` → `Active`; `Needs client approval` → `Needs approval`
- [ ] `Expiring` → `Expiring soon`
- [ ] `MFA` (visible) → `Two-step verification` in explanatory copy or `2FA` in compact controls
- [ ] `Revision` → `Version`
- [ ] `Working copy` → `Draft`; `Live` (badge/version/copy) → `Published`
- [ ] `Invitation` / `Invitations` → `Invite` / `Invites` (except `Invite` as a verb)
- [ ] `policies` (sign-in) → `Legal pages`
- [ ] `question` as a record noun → `FAQ` (keep `Question` as field label)
- [ ] `CMS` / `the app` / `the admin` → `admin panel`
- [ ] `website` → `site` (except proper names); `the content` in media toggle → `the file`
- [ ] `...` → `…`
- [ ] `UUID` → `ID`; raw `action` / `entity_type` values → mapped labels

## 7. Definition of done

- Every visible term maps to one backend concept; technical backend names are translated, not copied.
- Where the UI deliberately differs from a backend label, the translation is listed in this document.
- Every screen title matches its nav label, or the difference is intentional and documented here.
- Filters, badges, cards and detail sheets use the same state labels.
- Dialog titles, confirm buttons, toasts and empty states use the same record noun as the screen.
- Empty-state copy names the filter the way the control is labelled (e.g. "status filter", not "state filter").
- Loading skeleton copy matches the loaded screen's title and description.
- No raw backend identifiers, action codes, error codes, snake_case type names or environment variable names appear in normal staff copy.
- The final copy passes British English, sentence case, no exclamation marks and `…` checks.
