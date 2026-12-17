import type { ContentKind, StaffRole } from "@/lib/types/content"
import { findNavItem } from "@/config/navigation"

type ContentKindDefinition = {
  kind: ContentKind
  label: string
  plural: string
  route: string
  roles: readonly StaffRole[]
  description: string
}

const everyone: readonly StaffRole[] = ["admin", "editor"]

const CONTENT_KIND_DEFINITIONS: Record<ContentKind, ContentKindDefinition> = {
  landing_page: {
    kind: "landing_page",
    label: "Landing page",
    plural: "Landing page",
    route: "/sections",
    roles: everyone,
    description: "The one landing page. It is never created from the UI.",
  },
  section: {
    kind: "section",
    label: "Page section",
    plural: "Page sections",
    route: "/sections",
    roles: everyone,
    description: "One of the ten fixed landing-page sections.",
  },
  legal_page: {
    kind: "legal_page",
    label: "Legal page",
    plural: "Legal pages",
    route: "/legal",
    roles: everyone,
    description: "Privacy, cookies, terms or accessibility.",
  },
  service_group: {
    kind: "service_group",
    label: "Service group",
    plural: "Service groups",
    route: "/services",
    roles: everyone,
    description: "A category that holds two to six services.",
  },
  service: {
    kind: "service",
    label: "Service",
    plural: "Services",
    route: "/services",
    roles: everyone,
    description: "A service with a title and an outcome-led summary.",
  },
  project: {
    kind: "project",
    label: "Project",
    plural: "Projects",
    route: "/projects",
    roles: everyone,
    description: "A case study shown in Featured work.",
  },
  proof_figure: {
    kind: "proof_figure",
    label: "Proof figure",
    plural: "Proof figures",
    route: "/proof",
    roles: everyone,
    description: "A real number with a written approval.",
  },
  testimonial: {
    kind: "testimonial",
    label: "Testimonial",
    plural: "Testimonials",
    route: "/proof",
    roles: everyone,
    description: "A quote the client approved in writing.",
  },
  client_logo: {
    kind: "client_logo",
    label: "Client logo",
    plural: "Client logos",
    route: "/proof",
    roles: everyone,
    description: "A client mark, once the logo slot exists (D-9).",
  },
  settings: {
    kind: "settings",
    label: "Site settings",
    plural: "Site settings",
    route: "/settings",
    roles: everyone,
    description: "Company, contact, footer and SEO defaults.",
  },
}

type ContentSource = {
  href: string
  page: string
  plural: string
}

/** Where records of a kind are created and removed, and what that screen is called. */
export function contentSourceForKind(kind: ContentKind): ContentSource {
  const definition = CONTENT_KIND_DEFINITIONS[kind]
  const page = findNavItem(definition.route)?.item.title ?? definition.plural

  return { href: definition.route, page, plural: definition.plural }
}
