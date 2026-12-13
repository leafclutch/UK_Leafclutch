// ---------- shared ----------
export interface MediaImage {
  id: string;
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
}

export interface ProjectImage extends MediaImage {
  role: "cover" | "screenshot";
}

export interface Cta {
  label: string;
  href: string;
}

export interface Link {
  label: string;
  href: string;
}

// ---------- page shell ----------
export interface Seo {
  meta_title?: string | null;
  meta_description?: string | null;
  default_social_image_media_id?: string | null;
}

// ---------- section data, by key ----------
export interface HeroData {
  heading: string;
  body?: string | null;
  primary_cta?: Cta | null;
  secondary_cta?: Cta | null;
  media_id?: string | null;
}

export interface ProofItem {
  id: string;
  label: string;
  value: string;
  context?: string | null;
}

export interface ProofData {
  heading?: string | null;
  items: ProofItem[];
}

export interface ServiceItem {
  id: string;
  title: string;
  summary: string;
  icon?: MediaImage | null;
}

export interface ServiceGroup {
  id: string;
  title: string;
  description?: string | null;
  items: ServiceItem[];
}

export interface ServicesData {
  heading: string;
  intro?: string | null;
  groups: ServiceGroup[];
}

export interface NotSureData {
  heading: string;
  body: string;
  cta?: Cta | null;
}

export interface WorkItem {
  id: string;
  title: string;
  client_need: string;
  work_done: string;
  technologies: string[];
  result?: string | null;
  images: ProjectImage[];
  category?: string | null;
}

export interface WorkData {
  heading: string;
  intro?: string | null;
  items: WorkItem[];
}

export interface TitleBody {
  title: string;
  body: string;
}

export interface ProcessData {
  heading: string;
  intro?: string | null;
  stages?: TitleBody[];
  code_ownership_note?: string | null;
  security_note?: string | null;
  uk_hours_note?: string | null;
}

export interface AboutData {
  heading: string;
  body: string[];
  media_id?: string | null;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  attribution_name: string;
  attribution_role?: string | null;
  attribution_organisation?: string | null;
}

export interface TestimonialsData {
  heading?: string | null;
  intro?: string | null;
  items: TestimonialItem[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqsData {
  heading: string;
  intro?: string | null;
  items: FaqItem[];
}

export interface ServiceOption {
  id: string;
  label: string;
}

export interface ContactData {
  heading: string;
  body?: string | null;
  response_time_text?: string | null;
  what_happens_next?: string | null;
  calendar_link?: Cta | null;
  form: { services: ServiceOption[] };
}

// ---------- sections (discriminated on key) ----------
export type Section =
  | { key: "hero"; type: "hero"; data: HeroData }
  | { key: "proof"; type: "proof_figures"; data: ProofData }
  | { key: "services"; type: "service_groups"; data: ServicesData }
  | { key: "not-sure"; type: "not_sure"; data: NotSureData }
  | { key: "work"; type: "featured_work"; data: WorkData }
  | { key: "process"; type: "how_we_work"; data: ProcessData }
  | { key: "about"; type: "about"; data: AboutData }
  | { key: "testimonials"; type: "testimonials"; data: TestimonialsData }
  | { key: "faqs"; type: "faqs"; data: FaqsData }
  | { key: "contact"; type: "contact"; data: ContactData };

export type SectionKey = Section["key"];

export interface LandingPage {
  seo: Seo;
  sections: Section[];
}

// ---------- settings ----------
export interface OpeningDay {
  day:
    | "Monday"
    | "Tuesday"
    | "Wednesday"
    | "Thursday"
    | "Friday"
    | "Saturday"
    | "Sunday";
  closed: boolean;
  opens?: string | null;
  closes?: string | null;
}

export interface LegalLink {
  key: "privacy" | "cookies" | "terms" | "accessibility";
  slug: string;
  title: string;
  path: string;
}

export interface PrivacyNotice {
  version_id: string;
  version_label: string;
  title: string;
  path: string;
}

export interface SiteSettings {
  data: {
    company: {
      legal_name: string;
      country_of_incorporation: string;
      geographic_address: string;
      home_registry?: string | null;
      registration_number?: string | null;
      head_office_location?: string | null;
      legal_form?: string | null;
      limited_liability_status?: string | null;
      insolvency_information?: string | null;
      vat_number?: string | null;
    };
    contact: {
      email: string;
      phone?: string | null;
      working_hours: OpeningDay[];
    };
    footer_links: Link[];
    legal_pages: LegalLink[];
    privacy_notice: PrivacyNotice | null;
    seo_defaults: Seo;
  };
}
