import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Landing as ApiLanding,
  SiteSettings as ApiSiteSettings,
} from "@/lib/api/types";
import {
  getLandingPage,
  getSettings,
  mapLanding,
  mapSiteSettings,
} from "@/lib/content/mapper";
import { getLanding, getSite } from "@/lib/api/public";

vi.mock("@/lib/api/public", () => ({
  getLanding: vi.fn(),
  getSite: vi.fn(),
}));

const landing = {
  seo: {},
  sections: [
    {
      key: "featured_work",
      position: 3,
      payload: {
        section_key: "featured_work",
        heading: null,
      },
    },
    {
      key: "services",
      position: 2,
      payload: {
        section_key: "services",
        heading: null,
        introduction: "What we offer",
      },
    },
    {
      key: "hero",
      position: 1,
      payload: {
        section_key: "hero",
        headline: "Build something better",
      },
    },
  ],
  services: [],
  featured_projects: [
    {
      id: "project-1",
      slug: "project-one",
      title: "Project One",
      client_need: "A better website",
      work_done: "Design and development",
      technologies: ["Next.js"],
      media: [
        {
          role: "screenshot",
          media: {
            id: "image-2",
            url: "https://example.com/screenshot.jpg",
            alt: "Project screenshot",
          },
        },
        {
          role: "cover",
          media: {
            id: "image-1",
            url: "https://example.com/cover.jpg",
            alt: "Project cover",
          },
        },
      ],
    },
  ],
  proof_figures: [],
  testimonials: [],
  client_logos: [],
  faqs: [],
} satisfies ApiLanding;

const mappingLanding = {
  ...landing,
  seo: {
    meta_title: "Landing page",
    meta_description: "Landing page description.",
    default_social_image_media_id: "social-image",
  },
  sections: [
    {
      key: "hero",
      position: 1,
      payload: {
        section_key: "hero",
        headline: "A clearer headline",
        introduction: "A short introduction.",
        primary_action: { label: "Start a project", href: "#contact" },
        secondary_action: { label: "See our work", href: "#work" },
        media_id: "hero-image",
      },
    },
    {
      key: "proof_figures",
      position: 2,
      payload: {
        section_key: "proof_figures",
        heading: "Our track record",
      },
    },
    {
      key: "services",
      position: 3,
      payload: {
        section_key: "services",
        heading: "Services",
        introduction: "Services introduction.",
      },
    },
    {
      key: "not_sure",
      position: 4,
      payload: {
        section_key: "not_sure",
        heading: "Need a starting point?",
        body: "Tell us what you are trying to do.",
        action: { label: "Talk to us", href: "#contact" },
      },
    },
    {
      key: "featured_work",
      position: 5,
      payload: {
        section_key: "featured_work",
        heading: "Selected work",
        introduction: "Work introduction.",
      },
    },
    {
      key: "how_we_work",
      position: 6,
      payload: {
        section_key: "how_we_work",
        heading: null,
        introduction: "Process introduction.",
        stages: [
          { title: "Plan", body: "Agree the scope." },
          { title: "Build", body: "Deliver the work." },
        ],
        code_ownership_note: "You own the code.",
        security_note: "Security is considered throughout.",
        uk_hours_note: "We work UK hours.",
      },
    },
    {
      key: "about",
      position: 7,
      payload: {
        section_key: "about",
        heading: null,
        body: "About the company.",
        media_id: "about-image",
      },
    },
    {
      key: "testimonials",
      position: 8,
      payload: {
        section_key: "testimonials",
        heading: "Client feedback",
        introduction: "Feedback introduction.",
      },
    },
    {
      key: "faqs",
      position: 9,
      payload: {
        section_key: "faqs",
        heading: null,
        introduction: "FAQ introduction.",
      },
    },
    {
      key: "contact",
      position: 10,
      payload: {
        section_key: "contact",
        heading: null,
        introduction: "Contact introduction.",
        response_time_text: "We reply within one working day.",
        what_happens_next: "We will discuss your project.",
        calendar_link: {
          label: "Book a call",
          href: "https://example.com/book",
        },
      },
    },
  ],
  services: [
    {
      category: {
        id: "category-1",
        slug: "web",
        name: "Web development",
        description: "Web services description.",
      },
      items: [
        {
          id: "service-1",
          slug: "websites",
          title: "Websites",
          short_description: "Business websites.",
        },
        {
          id: "service-2",
          slug: "web-apps",
          title: "Web applications",
          short_description: "Custom web applications.",
        },
      ],
    },
  ],
  featured_projects: [
    {
      id: "project-1",
      slug: "project-one",
      title: "Project One",
      client_need: "A better website",
      work_done: "Design and development",
      result: "A faster website.",
      technologies: ["Next.js", "TypeScript"],
      category: {
        id: "category-1",
        slug: "web",
        name: "Web development",
        description: "Web services description.",
      },
      media: [
        {
          role: "cover",
          media: {
            id: "image-1",
            url: "https://example.com/cover.jpg",
            alt: "Project cover",
            width: 1200,
            height: 800,
          },
        },
      ],
    },
  ],
  proof_figures: [
    {
      id: "figure-1",
      value: "12",
      label: "Projects",
      context: "Completed projects.",
    },
  ],
  testimonials: [
    {
      id: "testimonial-1",
      quote: "A helpful team.",
      attribution_name: "Alex Client",
      attribution_role: "Founder",
      attribution_organisation: "Example Ltd",
    },
  ],
  faqs: [
    {
      id: "faq-1",
      question: "How do you work?",
      answer: "We agree a clear process.",
    },
  ],
} satisfies ApiLanding;

describe("mapLanding", () => {
  it("sorts sections by position", () => {
    const result = mapLanding(landing);

    expect(result.sections.map((section) => section.key)).toEqual([
      "hero",
      "services",
      "work",
    ]);
  });

  it("uses fallback headings when optional headings are null", () => {
    const result = mapLanding(landing);

    const services = result.sections.find(
      (section) => section.key === "services",
    );
    const work = result.sections.find((section) => section.key === "work");

    expect(services?.data.heading).toBe("Our Services");
    expect(work?.data.heading).toBe("Featured work");
  });

  it("places project cover media before screenshots", () => {
    const result = mapLanding(landing);

    const work = result.sections.find((section) => section.key === "work");

    expect(work?.data.items[0].images.map((image) => image.role)).toEqual([
      "cover",
      "screenshot",
    ]);
  });

  it("throws when the section key does not match its payload key", () => {
    const invalidLanding = {
      ...landing,
      sections: [
        {
          key: "services",
          position: 1,
          payload: {
            section_key: "hero",
            headline: "Unexpected hero",
          },
        },
      ],
    } satisfies ApiLanding;

    expect(() => mapLanding(invalidLanding)).toThrow(
      'Landing section key "services" does not match payload key "hero".',
    );
  });

  it("maps SEO, hero, proof figures, and the not-sure CTA", () => {
    const result = mapLanding(mappingLanding);
    const hero = result.sections.find((section) => section.key === "hero");
    const proof = result.sections.find((section) => section.key === "proof");
    const notSure = result.sections.find(
      (section) => section.key === "not-sure",
    );

    expect(result.seo).toEqual({
      meta_title: "Landing page",
      meta_description: "Landing page description.",
      default_social_image_media_id: "social-image",
    });
    expect(hero?.data).toEqual({
      heading: "A clearer headline",
      body: "A short introduction.",
      primary_cta: { label: "Start a project", href: "#contact" },
      secondary_cta: { label: "See our work", href: "#work" },
      media_id: "hero-image",
    });
    expect(proof?.data).toEqual({
      heading: "Our track record",
      items: [
        {
          id: "figure-1",
          value: "12",
          label: "Projects",
          context: "Completed projects.",
        },
      ],
    });
    expect(notSure?.data).toEqual({
      heading: "Need a starting point?",
      body: "Tell us what you are trying to do.",
      cta: { label: "Talk to us", href: "#contact" },
    });
  });

  it("maps service groups, project details, and contact form options", () => {
    const result = mapLanding(mappingLanding);
    const services = result.sections.find(
      (section) => section.key === "services",
    );
    const work = result.sections.find((section) => section.key === "work");
    const contact = result.sections.find(
      (section) => section.key === "contact",
    );

    expect(services?.data.groups).toEqual([
      {
        id: "category-1",
        title: "Web development",
        description: "Web services description.",
        items: [
          {
            id: "service-1",
            title: "Websites",
            summary: "Business websites.",
            icon: null,
          },
          {
            id: "service-2",
            title: "Web applications",
            summary: "Custom web applications.",
            icon: null,
          },
        ],
      },
    ]);
    expect(work?.data.items[0]).toMatchObject({
      id: "project-1",
      title: "Project One",
      client_need: "A better website",
      work_done: "Design and development",
      technologies: ["Next.js", "TypeScript"],
      result: "A faster website.",
      category: "Web development",
      images: [
        {
          id: "image-1",
          url: "https://example.com/cover.jpg",
          alt: "Project cover",
          width: 1200,
          height: 800,
          role: "cover",
        },
      ],
    });
    expect(contact?.data).toEqual({
      heading: "Contact",
      body: "Contact introduction.",
      response_time_text: "We reply within one working day.",
      what_happens_next: "We will discuss your project.",
      calendar_link: { label: "Book a call", href: "https://example.com/book" },
      form: {
        services: [
          { id: "service-1", label: "Websites" },
          { id: "service-2", label: "Web applications" },
        ],
      },
    });
  });

  it("maps process, about, testimonial, and FAQ content", () => {
    const result = mapLanding(mappingLanding);
    const process = result.sections.find(
      (section) => section.key === "process",
    );
    const about = result.sections.find((section) => section.key === "about");
    const testimonials = result.sections.find(
      (section) => section.key === "testimonials",
    );
    const faqs = result.sections.find((section) => section.key === "faqs");

    expect(process?.data).toMatchObject({
      heading: "How We Work",
      intro: "Process introduction.",
      stages: [
        { title: "Plan", body: "Agree the scope." },
        { title: "Build", body: "Deliver the work." },
      ],
      code_ownership_note: "You own the code.",
      security_note: "Security is considered throughout.",
      uk_hours_note: "We work UK hours.",
    });
    expect(about?.data).toEqual({
      heading: "About Us",
      body: ["About the company."],
      media_id: "about-image",
    });
    expect(testimonials?.data.items).toEqual([
      {
        id: "testimonial-1",
        quote: "A helpful team.",
        attribution_name: "Alex Client",
        attribution_role: "Founder",
        attribution_organisation: "Example Ltd",
      },
    ]);
    expect(faqs?.data).toEqual({
      heading: "FAQs",
      intro: "FAQ introduction.",
      items: [
        {
          id: "faq-1",
          question: "How do you work?",
          answer: "We agree a clear process.",
        },
      ],
    });
  });
});

describe("mapSiteSettings", () => {
  it("maps company, contact, links, privacy notice, and SEO settings", () => {
    const settings = {
      legal_name: "Example Ltd",
      country_of_incorporation: "United Kingdom",
      geographic_address: "London",
      contact_email: "hello@example.com",
      phone: "+442079460958",
      home_registry: "Companies House",
      registration_number: "12345678",
      head_office_location: "London",
      legal_form: "Private limited company",
      limited_liability_status: "Limited",
      insolvency_information: "None",
      vat_number: "GB123456789",
      working_hours: [
        { day: "Monday", closed: false, opens: "09:00", closes: "17:00" },
        { day: "Saturday", closed: true },
      ],
      footer_links: [{ label: "Contact", href: "/#contact" }],
      legal_pages: [
        {
          key: "privacy",
          slug: "privacy",
          title: "Privacy notice",
          path: "/privacy",
        },
      ],
      privacy_notice: {
        version_id: "notice-1",
        version_label: "Version 2",
        title: "Privacy notice",
        path: "/privacy",
      },
      seo_defaults: {
        meta_title: "Example",
        meta_description: "Example description.",
        default_social_image_media_id: "social-image",
      },
    } satisfies ApiSiteSettings;

    expect(mapSiteSettings(settings)).toEqual({
      data: {
        company: {
          legal_name: "Example Ltd",
          country_of_incorporation: "United Kingdom",
          geographic_address: "London",
          home_registry: "Companies House",
          registration_number: "12345678",
          head_office_location: "London",
          legal_form: "Private limited company",
          limited_liability_status: "Limited",
          insolvency_information: "None",
          vat_number: "GB123456789",
        },
        contact: {
          email: "hello@example.com",
          phone: "+442079460958",
          working_hours: [
            { day: "Monday", closed: false, opens: "09:00", closes: "17:00" },
            {
              day: "Saturday",
              closed: true,
              opens: undefined,
              closes: undefined,
            },
          ],
        },
        footer_links: [{ label: "Contact", href: "/#contact" }],
        legal_pages: [
          {
            key: "privacy",
            slug: "privacy",
            title: "Privacy notice",
            path: "/privacy",
          },
        ],
        privacy_notice: {
          version_id: "notice-1",
          version_label: "Version 2",
          title: "Privacy notice",
          path: "/privacy",
        },
        seo_defaults: {
          meta_title: "Example",
          meta_description: "Example description.",
          default_social_image_media_id: "social-image",
        },
      },
    });
  });
});

const mockedGetLanding = vi.mocked(getLanding);
const mockedGetSite = vi.mocked(getSite);

describe("content data fetching", () => {
  beforeEach(() => {
    mockedGetLanding.mockReset();
    mockedGetSite.mockReset();
  });

  it("maps the landing response returned by getLanding", async () => {
    mockedGetLanding.mockResolvedValue(landing);

    const result = await getLandingPage();

    expect(mockedGetLanding).toHaveBeenCalledOnce();
    expect(result.sections.map((section) => section.key)).toEqual([
      "hero",
      "services",
      "work",
    ]);
    expect(result.sections[0].data).toMatchObject({
      heading: "Build something better",
    });
  });

  it("maps non-null site settings returned by getSite", async () => {
    const settings = {
      legal_name: "Example Ltd",
      country_of_incorporation: "United Kingdom",
      geographic_address: "London",
      contact_email: "hello@example.com",
      working_hours: [],
      footer_links: [],
      legal_pages: [],
      privacy_notice: null,
      seo_defaults: {},
    } satisfies ApiSiteSettings;
    mockedGetSite.mockResolvedValue(settings);

    const result = await getSettings();

    expect(mockedGetSite).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      data: {
        company: {
          legal_name: "Example Ltd",
          country_of_incorporation: "United Kingdom",
        },
        contact: { email: "hello@example.com" },
        privacy_notice: null,
      },
    });
  });
});
