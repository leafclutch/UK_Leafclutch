import { navForRole, navGroups, type Role } from "@/config/navigation"
import { SETTINGS_TABS } from "@/config/settings-fields"
import { SECTION_DEFINITIONS } from "@/config/section-fields"
import { SECTION_KEYS } from "@/lib/types/content"

export type SearchChild = {
  id: string
  title: string
  href: string
  keywords: readonly string[]
}

export type SearchPage = {
  href: string
  title: string
  group: string
  keywords: readonly string[]
  children: readonly SearchChild[]
}

/** Words staff actually type, mapped to the screen that answers them. */
const PAGE_KEYWORDS: Record<string, readonly string[]> = {
  "/": ["home", "overview", "stats", "summary", "activity", "review"],
  "/sections": ["home page", "landing page", "hero", "copy", "content"],
  "/services": ["offerings", "categories", "service"],
  "/projects": ["portfolio", "case studies", "work", "clients"],
  "/proof": ["testimonials", "figures", "logos", "social proof", "stats"],
  "/faqs": ["questions", "answers", "help"],
  "/media": ["images", "files", "alt text", "uploads", "assets"],
  "/legal": ["privacy", "cookies", "terms", "accessibility", "policies", "gdpr"],
  "/enquiries": ["inbox", "messages", "leads", "contact form", "status"],
  "/approvals": ["review", "client approval", "proof", "publish", "expiry"],
  "/settings": ["company", "contact", "opening hours", "registration", "footer", "seo"],
  "/users": ["staff", "team", "roles", "invites", "accounts"],
  "/audit": ["history", "log", "changes", "who changed"],
}

const sectionChildren: SearchChild[] = SECTION_KEYS.map((key) => ({
  id: `section-${key}`,
  title: SECTION_DEFINITIONS[key].title,
  href: "/sections",
  keywords: [key.replaceAll("-", " ")],
}))

const settingsChildren: SearchChild[] = SETTINGS_TABS.map((tab) => ({
  id: `settings-${tab.id}`,
  title: tab.title,
  href: "/settings",
  keywords: [tab.description ?? ""],
}))

const proofChildren: SearchChild[] = [
  {
    id: "view-proof-figures",
    title: "Proof figures",
    href: "/proof",
    keywords: ["numbers", "stats"],
  },
  {
    id: "view-proof-testimonials",
    title: "Testimonials",
    href: "/proof",
    keywords: ["quotes", "reviews", "social proof"],
  },
  {
    id: "view-proof-logos",
    title: "Client logos",
    href: "/proof",
    keywords: ["client logos", "brands"],
  },
]

const legalChildren: SearchChild[] = [
  { id: "legal-privacy", title: "Privacy notice", href: "/legal", keywords: ["privacy", "gdpr"] },
  {
    id: "legal-cookies",
    title: "Cookie information",
    href: "/legal",
    keywords: ["cookies", "tracking"],
  },
  { id: "legal-terms", title: "Terms of use", href: "/legal", keywords: ["terms", "contract"] },
  {
    id: "legal-accessibility",
    title: "Accessibility statement",
    href: "/legal",
    keywords: ["accessibility", "a11y"],
  },
]

const CHILDREN: Record<string, readonly SearchChild[]> = {
  "/sections": sectionChildren,
  "/services": [
    {
      id: "view-service-categories",
      title: "Categories",
      href: "/services",
      keywords: ["service categories", "groups"],
    },
  ],
  "/proof": proofChildren,
  "/legal": legalChildren,
  "/settings": settingsChildren,
}

export const searchPages: SearchPage[] = navGroups.flatMap((group) =>
  group.items.map((item) => ({
    href: item.href,
    title: item.title,
    group: group.label,
    keywords: PAGE_KEYWORDS[item.href] ?? [],
    children: CHILDREN[item.href] ?? [],
  })),
)

/** Pages a role cannot open are not searchable either. */
export function searchPagesForRole(role: Role): SearchPage[] {
  const allowed = new Set(navForRole(role).flatMap((group) => group.items.map((item) => item.href)))

  return searchPages.filter((page) => allowed.has(page.href))
}
