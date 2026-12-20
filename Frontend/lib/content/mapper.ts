import { getLanding, getSite } from "@/lib/api/public";
import type {
  Landing as ApiLanding,
  SiteSettings as ApiSiteSettings,
} from "@/lib/api/types";
import type {
  AboutData,
  Cta,
  FaqsData,
  HeroData,
  LandingPage,
  MediaImage,
  NotSureData,
  ProcessData,
  ProjectImage,
  ProofData,
  ServicesData,
  SiteSettings,
  TestimonialsData,
  WorkData,
} from "@/types/content";

type ApiPayload = ApiLanding["sections"][number]["payload"];
type ApiHeroPayload = Extract<ApiPayload, { section_key: "hero" }>;
type ApiAction = NonNullable<ApiHeroPayload["primary_action"]>;
type ApiMedia =
  ApiLanding["featured_projects"][number]["media"][number]["media"];
type ApiSectionKey = ApiLanding["sections"][number]["key"];

const SECTION_HEADING_FALLBACKS = {
  services: "Our Services",
  work: "Featured work",
  process: "How We Work",
  about: "About Us",
  faqs: "FAQs",
  contact: "Contact",
} as const;

function mapAction(
  action: ApiAction | null | undefined,
): Cta | null | undefined {
  if (action == null) return action;
  return { label: action.label, href: action.href };
}

function mapMedia(media: ApiMedia): MediaImage {
  return {
    id: media.id,
    url: media.url,
    alt: media.alt,
    width: media.width,
    height: media.height,
  };
}

function assertSectionKey(actual: ApiSectionKey, expected: ApiSectionKey) {
  if (actual !== expected) {
    throw new Error(
      `Landing section key "${actual}" does not match payload key "${expected}".`,
    );
  }
}

function mapSection(
  section: ApiLanding["sections"][number],
  landing: ApiLanding,
) {
  const { payload } = section;

  switch (payload.section_key) {
    case "hero": {
      assertSectionKey(section.key, "hero");
      const data: HeroData = {
        heading: payload.headline,
        body: payload.introduction,
        primary_cta: mapAction(payload.primary_action),
        secondary_cta: mapAction(payload.secondary_action),
        media_id: payload.media_id,
      };
      return { key: "hero", type: "hero", data } as const;
    }

    case "proof_figures": {
      assertSectionKey(section.key, "proof_figures");
      const data: ProofData = {
        heading: payload.heading,
        items: landing.proof_figures.map((figure) => ({
          id: figure.id,
          value: figure.value,
          label: figure.label,
          context: figure.context,
        })),
      };
      return { key: "proof", type: "proof_figures", data } as const;
    }

    case "services": {
      assertSectionKey(section.key, "services");
      const data: ServicesData = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.services,
        intro: payload.introduction,
        groups: landing.services.map(({ category, items }) => ({
          id: category.id,
          title: category.name,
          description: category.description,
          items: items.map((item) => ({
            id: item.id,
            title: item.title,
            summary: item.short_description,
            icon: item.icon ? mapMedia(item.icon) : null,
          })),
        })),
      };
      return { key: "services", type: "service_groups", data } as const;
    }

    case "not_sure": {
      assertSectionKey(section.key, "not_sure");
      const data: NotSureData = {
        heading: payload.heading,
        body: payload.body,
        cta: mapAction(payload.action),
      };
      return { key: "not-sure", type: "not_sure", data } as const;
    }

    case "featured_work": {
      assertSectionKey(section.key, "featured_work");
      const data: WorkData = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.work,
        intro: payload.introduction,
        items: landing.featured_projects.map((project) => ({
          id: project.id,
          title: project.title,
          client_need: project.client_need,
          work_done: project.work_done,
          technologies: project.technologies,
          result: project.result,
          category:
            project.category === undefined
              ? undefined
              : project.category === null
                ? null
                : project.category.name,
          // Public media carries roles rather than a cover-first ordering.
          images: [...project.media]
            .sort(
              (left, right) =>
                Number(right.role === "cover") - Number(left.role === "cover"),
            )
            .map(
              ({ role, media }): ProjectImage => ({
                ...mapMedia(media),
                role,
              }),
            ),
        })),
      };
      return { key: "work", type: "featured_work", data } as const;
    }

    case "how_we_work": {
      assertSectionKey(section.key, "how_we_work");
      const data: ProcessData = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.process,
        intro: payload.introduction,
        stages: payload.stages?.map(({ title, body }) => ({ title, body })),
        code_ownership_note: payload.code_ownership_note,
        security_note: payload.security_note,
        uk_hours_note: payload.uk_hours_note,
      };
      return { key: "process", type: "how_we_work", data } as const;
    }

    case "about": {
      assertSectionKey(section.key, "about");
      const data: AboutData = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.about,
        body: [payload.body],
        media_id: payload.media_id,
      };
      return { key: "about", type: "about", data } as const;
    }

    case "testimonials": {
      assertSectionKey(section.key, "testimonials");
      const data: TestimonialsData = {
        heading: payload.heading,
        intro: payload.introduction,
        items: landing.testimonials.map((testimonial) => ({
          id: testimonial.id,
          quote: testimonial.quote,
          attribution_name: testimonial.attribution_name,
          attribution_role: testimonial.attribution_role,
          attribution_organisation: testimonial.attribution_organisation,
        })),
      };
      return { key: "testimonials", type: "testimonials", data } as const;
    }

    case "faqs": {
      assertSectionKey(section.key, "faqs");
      const data: FaqsData = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.faqs,
        intro: payload.introduction,
        items: landing.faqs.map(({ id, question, answer }) => ({
          id,
          question,
          answer,
        })),
      };
      return { key: "faqs", type: "faqs", data } as const;
    }

    case "contact": {
      assertSectionKey(section.key, "contact");
      const data = {
        heading: payload.heading ?? SECTION_HEADING_FALLBACKS.contact,
        body: payload.introduction,
        response_time_text: payload.response_time_text,
        what_happens_next: payload.what_happens_next,
        calendar_link: mapAction(payload.calendar_link),
        form: {
          services: landing.services.flatMap(({ items }) =>
            items.map(({ id, title }) => ({ id, label: title })),
          ),
        },
      };
      return { key: "contact", type: "contact", data } as const;
    }
  }
}

export function mapLanding(landing: ApiLanding): LandingPage {
  return {
    seo: {
      meta_title: landing.seo.meta_title,
      meta_description: landing.seo.meta_description,
      default_social_image_media_id: landing.seo.default_social_image_media_id,
    },
    sections: [...landing.sections]
      .sort((left, right) => left.position - right.position)
      .map((section) => mapSection(section, landing)),
  };
}

export function mapSiteSettings(settings: ApiSiteSettings): SiteSettings {
  return {
    data: {
      company: {
        legal_name: settings.legal_name,
        country_of_incorporation: settings.country_of_incorporation,
        geographic_address: settings.geographic_address,
        home_registry: settings.home_registry,
        registration_number: settings.registration_number,
        head_office_location: settings.head_office_location,
        legal_form: settings.legal_form,
        limited_liability_status: settings.limited_liability_status,
        insolvency_information: settings.insolvency_information,
        vat_number: settings.vat_number,
      },
      contact: {
        email: settings.contact_email,
        phone: settings.phone,
        working_hours: settings.working_hours.map((hours) => ({
          day: hours.day,
          closed: hours.closed,
          opens: hours.opens,
          closes: hours.closes,
        })),
      },
      footer_links: settings.footer_links.map(({ label, href }) => ({
        label,
        href,
      })),
      legal_pages: settings.legal_pages.map(({ key, slug, title, path }) => ({
        key,
        slug,
        title,
        path,
      })),
      privacy_notice: settings.privacy_notice
        ? {
            version_id: settings.privacy_notice.version_id,
            version_label: settings.privacy_notice.version_label,
            title: settings.privacy_notice.title,
            path: settings.privacy_notice.path,
          }
        : null,
      seo_defaults: {
        meta_title: settings.seo_defaults.meta_title,
        meta_description: settings.seo_defaults.meta_description,
        default_social_image_media_id:
          settings.seo_defaults.default_social_image_media_id,
      },
    },
  };
}

export async function getLandingPage(): Promise<LandingPage> {
  return mapLanding(await getLanding());
}

export async function getSettings(): Promise<SiteSettings | null> {
  const settings = await getSite();
  return settings === null ? null : mapSiteSettings(settings);
}
