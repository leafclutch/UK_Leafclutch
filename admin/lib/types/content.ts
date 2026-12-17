/**
 * Content domain types shared by the field registry, navigation and screens.
 *
 * Wire payload shapes live in the generated `lib/api/schema.d.ts` and
 * `lib/api/types.ts`; this file holds only the small vocabularies the admin
 * itself needs. Do not re-model API responses here.
 */

export const CONTENT_STATUSES = [
  "draft",
  "in_review",
  "published",
  "unpublished",
  "archived",
] as const

export type ContentStatus = (typeof CONTENT_STATUSES)[number]

export const CONTENT_KINDS = [
  "landing_page",
  "section",
  "legal_page",
  "service_group",
  "service",
  "project",
  "proof_figure",
  "testimonial",
  "client_logo",
  "settings",
] as const

export type ContentKind = (typeof CONTENT_KINDS)[number]

export const SECTION_KEYS = [
  "hero",
  "proof",
  "services",
  "not-sure",
  "work",
  "process",
  "about",
  "testimonials",
  "faqs",
  "contact",
] as const

export type SectionKey = (typeof SECTION_KEYS)[number]

export type SectionTypeByKey = {
  hero: "hero"
  proof: "proof_figures"
  services: "services"
  "not-sure": "not_sure"
  work: "featured_work"
  process: "how_we_work"
  about: "about"
  testimonials: "testimonials"
  faqs: "faqs"
  contact: "contact"
}

export type SectionItemKind = Extract<
  ContentKind,
  "proof_figure" | "service" | "project" | "testimonial"
>

export const STAFF_ROLES = ["admin", "editor"] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

export const MEDIA_ROLES = [
  "project_image",
  "about_image",
  "og_image",
  "client_logo",
  "site_logo",
] as const

export type MediaRole = (typeof MEDIA_ROLES)[number]

export type BlockKind = "h2" | "p" | "ul" | "table"
