# Leafclutch Technologies UK Frontend

The public-facing Next.js website for Leafclutch Technologies, a Nepal-based software company serving businesses in the UK.

This frontend is the Phase 1 landing website. It uses the Next.js App Router, React, TypeScript and Tailwind CSS. Landing-page and legal content come from the FastAPI public API; the backend is not bundled into this frontend.

## Requirements

- Node.js 20 or newer
- npm
- Access to the FastAPI backend for live content and enquiries
- A Cloudflare Turnstile site key for enquiry submissions

## Quick start

From the repository root:

```powershell
cd Frontend
npm install
Copy-Item .env.example .env.local
```

Fill in the values in `.env.local`, then start the frontend:

```powershell
npm run dev
```

The site is available at `http://localhost:3000` by default.

To run the frontend against a locally running backend, set `API_BASE_URL=http://localhost:8000` and start the backend according to its own README. The default API base URL in `lib/api/config.ts` is `http://localhost:8000`.

## Environment variables

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `API_BASE_URL` | Recommended | Server | Base URL for FastAPI. Falls back to `http://localhost:8000`. |
| `NEXT_PUBLIC_SITE_URL` | Production | Browser/server | Canonical public origin used by robots and sitemap generation. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Enquiries | Browser | Cloudflare Turnstile site key. Enquiry submission is disabled when absent. |
| `BFF_SHARED_SECRET` | Enquiries | Server | Shared secret sent from the Next.js BFF proxy to FastAPI. Never expose this variable to the browser. |
| `REVALIDATE_SECRET` | Revalidation | Server | Shared secret required by `POST /api/revalidate`. Must match the backend `REVALIDATE_SECRET`. Never expose this variable to the browser. |

Use `.env.local` for local values. `.env.example` is the tracked template. Do not commit real keys or secrets.

The production robots and sitemap routes require `NEXT_PUBLIC_SITE_URL`. In development they use `http://localhost:3000`.

## Backend revalidation integration

The backend calls `POST /api/revalidate` after a committed publish, unpublish or rollback. The request uses `X-Revalidate-Secret` and the existing JSON fields `collection`, `entity_id`, `version_id` and `action`. Configure `NEXT_REVALIDATE_URL` in the backend as `https://<next-origin>/api/revalidate`, and set the backend `REVALIDATE_SECRET` and frontend `REVALIDATE_SECRET` to the same server-only value.

The endpoint revalidates the landing cache for landing collections, site settings and the sitemap for settings/legal changes, and all known legal-page caches/routes for legal-page changes. It does not accept caller-provided tags or paths.

The backend currently has no retry mechanism or reliable failure record for revalidation calls. A committed content change can therefore remain on the existing cache fallback for up to 300 seconds after a failed or timed-out hook. This does not guarantee the one-minute freshness requirement.

Backend integration gaps remain:

- Collection ordering changes public landing-page order but has no revalidation hook.
- Project approval creation/revocation changes whether projects are publicly visible but has no revalidation hook.
- Proof-item approval creation/revocation changes whether figures, testimonials or logos are publicly visible but has no revalidation hook.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run strict TypeScript checking without emitting files |
| `npm run test` | Run the Vitest suite once |
| `npm run api:types` | Regenerate `lib/api/schema.d.ts` from `openapi/index.yaml` |

Before submitting a change, run:

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
```

## Implemented pages and routes

| Route | Purpose |
| --- | --- |
| `/` | Server-rendered landing page assembled from published API sections |
| `/[slug]` | Published legal page, including privacy, cookies, terms or accessibility pages |
| `/api/public/enquiries` | Same-origin BFF POST route that forwards enquiries to FastAPI |
| `/robots.txt` | Search-engine crawling rules |
| `/sitemap.xml` | Homepage and published legal-page URLs |

Unknown routes use the custom 404 page. Route and data-loading failures use the custom error page.

## Content and backend integration

The frontend does not use Supabase, Prisma, a database or server actions for content.

Public API calls use:

- `GET /api/v1/public/site`
- `GET /api/v1/public/landing`
- `GET /api/v1/public/legal/{key}`

These endpoints are described in `openapi/index.yaml`. Generated TypeScript request and response shapes live in `lib/api/schema.d.ts`; regenerate that file with `npm run api:types` after updating the OpenAPI document.

The data flow is:

```text
FastAPI public API
  -> lib/api/public.ts
  -> lib/api/client.ts
  -> lib/content/mapper.ts
  -> lib/content/index.ts
  -> page and section components
```

- `lib/api/client.ts` adds JSON headers, parses successful responses and converts network or structured HTTP failures into `ApiError`.
- `lib/api/public.ts` performs public API requests and fallback revalidation settings.
- `lib/content/mapper.ts` converts backend payloads into frontend-facing typed content.
- `lib/content/index.ts` provides cached content access and is the main frontend content facade.
- Components receive typed props and do not fetch API data themselves.

Landing content and site settings are cached for 300 seconds as stale/revalidating values, with a 3600-second expiry. Public API tags are used for cache revalidation when the backend provides the relevant hooks.

## Landing-page sections

The landing page renders published sections in the order returned by the API:

1. Header and mobile navigation
2. Hero
3. Proof figures, when items exist
4. Services
5. “Not sure what you need?” prompt
6. Featured work
7. How we work
8. About
9. Testimonials, when approved items exist
10. FAQs
11. Contact and enquiry form
12. Footer

The section renderer is in `app/page.tsx`. Empty optional collections such as proof figures and testimonials return no section. Section payloads are strongly typed in `types/content.ts`.

## Enquiry form

The enquiry form submits to the same-origin BFF route at `/api/public/enquiries`. The BFF:

- Accepts only JSON requests.
- Requires `BFF_SHARED_SECRET`.
- Reads the visitor IP only from `CF-Connecting-IP`, rather than accepting a browser-supplied forwarding header.
- Forwards the JSON body, shared secret and client IP to FastAPI.
- Allows only a limited set of response headers through to the browser.
- Returns `503` for missing proxy configuration or `502` for backend connection failures.

The browser form validates name, email, company, message and consent, focuses the first invalid control, and announces field errors through associated `aria-describedby` text. It includes:

- Name
- Email
- Optional company
- Optional service selection
- Message
- Privacy-notice consent
- A honeypot field
- Cloudflare Turnstile

The privacy notice must be published before submission is enabled. Turnstile is mandatory unless the honeypot field is populated. Submission success and API failures use accessible toasts and preserve form values after recoverable failures.

The contract for the enquiry payload and response is generated from `openapi/index.yaml`.

## Accessibility and UX

- British English, including organisation and contact terminology
- Server-rendered semantic HTML
- `lang="en-GB"`
- Visible keyboard focus styles and 44px minimum control targets
- Mobile-first layouts
- Keyboard-operable mobile navigation and FAQ accordions
- Reduced-motion handling for GSAP and CSS transitions
- Screen-reader labels, live form feedback and first-invalid-field focus
- Optional sections hidden when their API data is empty

The FAQ pattern uses buttons with `aria-expanded` and `aria-controls`. The mobile menu closes with Escape and returns focus to the menu button.

## Styling and assets

Global design tokens, Tailwind theme values and reusable component classes are in `app/globals.css`. Fonts are loaded with `next/font/google` in `app/layout.tsx`.

Current asset locations:

| Location | Content |
| --- | --- |
| `assets/` | Imported logos and about/error images |
| `public/hero/` | Hero collage WebP images |
| `public/mask.png` | About-section image mask |
| `public/placeholder.webp` | Featured-project fallback image |

The implementation currently uses temporary brand values and obviously placeholder content where real data is unavailable. Do not add invented metrics, client names, testimonials or legal details.

## Project structure

```text
app/
  api/public/enquiries/       Same-origin enquiry BFF
  [slug]/                     Published legal pages
  layout.tsx                  Site shell, fonts and global metadata
  page.tsx                    Landing-page section composition
  globals.css                 Tailwind import and design tokens
  robots.ts                   robots.txt
  sitemap.ts                  sitemap.xml
components/
  sections/                   Page sections
  ui/                         Shared section, form and presentation components
constants/
  navigation.ts               Header/footer navigation labels and paths
lib/
  api/                        API client, public endpoints, errors and generated types
  content/                    Content facade and API-to-UI mapping
  gsap/                       Shared GSAP setup
openapi/
  index.yaml                  Frontend/backend API contract source
tests/
  api/                        API client and BFF tests
  app/                        Page, legal-page and sitemap tests
  components/                 Component and interaction tests
  content/                    Content facade and mapping tests
types/
  content.ts                  Frontend section and site-settings types
public/                       Public static media
assets/                      Imported static media
```

## Tests

Vitest is configured in `vitest.config.mts` with jsdom and Testing Library setup from `tests/setup.ts`.

The suite covers:

- API request construction and structured error handling
- Enquiry BFF forwarding and security checks
- Landing-page section mapping and rendering
- Site settings and legal-page mapping
- Sitemap and published legal URLs
- Contact-form validation, submission states, honeypot behaviour and Turnstile requirements
- Mobile navigation, Escape handling and focus return
- FAQ and featured-work accordions
- Footer, service and work rendering

Run the suite with:

```powershell
npm run test
```

## Working conventions

- Keep changes inside `Frontend/` unless the task explicitly spans another project.
- Use strict TypeScript; avoid `any`.
- Keep components small and content-driven.
- Components receive typed props; keep data fetching in `lib/content/` and API code in `lib/api/`.
- Use server components by default and add `use client` only for browser interactions.
- Keep data fetching server-side so HTML remains server-rendered.
- Use British English and UK date, phone and working-hour formats.
- Do not add prices or unverifiable claims.
- Do not hard-code new colours, fonts or brand content in components; use design tokens and API content.
- Do not load analytics or consent-dependent scripts before consent.
- Do not add Supabase, Prisma, database code or server actions.

For more project-specific implementation rules, read `AGENTS.md` before making frontend changes.

## Open integration decisions

The following values are intentionally not finalised in the frontend:

- Final API contract refinements
- Final brand guide and design-token values
- Public domain choice

When one of these decisions affects implementation, build a typed, configurable integration point rather than inventing final content or infrastructure.