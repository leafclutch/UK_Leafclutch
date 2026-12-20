import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";

import Home, { generateMetadata } from "@/app/page";
import { getLandingPage, getSettings } from "@/lib/content/index";
import type { LandingPage, SiteSettings } from "@/types/content";

vi.mock("@/lib/content/index", () => ({
  getLandingPage: vi.fn(),
  getSettings: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
}));

vi.mock("@/components/sections/Hero", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="hero" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Proof", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="proof" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Services", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="services" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/NotSure", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="not-sure" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Work", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="work" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/HowWeWork", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="process" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/About", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="about" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Testimonials", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="testimonials" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Faq", () => ({
  default: ({ data }: { data: { heading?: string } }) => (
    <div data-testid="faqs" data-heading={data.heading} />
  ),
}));

vi.mock("@/components/sections/Contact", () => ({
  default: ({
    data,
    contact,
    privacyNotice,
  }: {
    data: { heading?: string };
    contact: { email: string };
    privacyNotice: { path: string } | null;
  }) => (
    <div
      data-testid="contact"
      data-heading={data.heading}
      data-email={contact.email}
      data-privacy-path={privacyNotice?.path ?? "none"}
    />
  ),
}));

const mockedGetLandingPage = vi.mocked(getLandingPage);
const mockedGetSettings = vi.mocked(getSettings);
const mockedNotFound = vi.mocked(notFound);

beforeEach(() => {
  mockedNotFound.mockImplementation(() => {
    throw new Error("NEXT_NOT_FOUND");
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const page = {
  sections: [
    { key: "hero", data: { heading: "Hero heading" } },
    { key: "proof", data: { heading: "Proof heading" } },
    { key: "services", data: { heading: "Services heading" } },
    { key: "not-sure", data: { heading: "Not Sure heading" } },
    { key: "work", data: { heading: "Work heading" } },
    { key: "process", data: { heading: "Process heading" } },
    { key: "about", data: { heading: "About heading" } },
    { key: "testimonials", data: { heading: "Testimonials heading" } },
    { key: "faqs", data: { heading: "FAQs heading" } },
    { key: "contact", data: { heading: "Contact heading" } },
  ],
} as unknown as LandingPage;

const settings = {
  data: {
    contact: {
      email: "hello@example.com",
    },
    privacy_notice: {
      path: "/privacy",
    },
  },
} as unknown as SiteSettings;

describe("Home page", () => {
  it("prefers landing SEO metadata when it is available", async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...page,
      seo: {
        meta_title: "Landing title",
        meta_description: "Landing description",
      },
    } as LandingPage);
    mockedGetSettings.mockResolvedValue({
      ...settings,
      data: {
        ...settings.data,
        seo_defaults: {
          meta_title: "Default title",
          meta_description: "Default description",
        },
      },
    } as SiteSettings);

    await expect(generateMetadata()).resolves.toEqual({
      title: "Landing title",
      description: "Landing description",
    });
  });

  it("falls back to site SEO defaults when landing SEO values are absent", async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...page,
      seo: {
        meta_title: null,
        meta_description: null,
      },
    } as LandingPage);
    mockedGetSettings.mockResolvedValue({
      ...settings,
      data: {
        ...settings.data,
        seo_defaults: {
          meta_title: "Default title",
          meta_description: "Default description",
        },
      },
    } as SiteSettings);

    await expect(generateMetadata()).resolves.toEqual({
      title: "Default title",
      description: "Default description",
    });
  });

  it("does not fail to generate metadata when settings are unavailable", async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...page,
      seo: {},
    } as LandingPage);
    mockedGetSettings.mockResolvedValue(null);

    await expect(generateMetadata()).resolves.toEqual({
      title: undefined,
      description: undefined,
    });
  });

  it("calls notFound when settings are unavailable", async () => {
    mockedGetLandingPage.mockResolvedValue(page);
    mockedGetSettings.mockResolvedValue(null);

    await expect(Home()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockedNotFound).toHaveBeenCalledOnce();
  });

  it("renders the correct component for each section type", async () => {
    mockedGetLandingPage.mockResolvedValue(page);
    mockedGetSettings.mockResolvedValue(settings);

    render(await Home());

    const expectedSections = [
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
    ];

    for (const section of expectedSections) {
      expect(screen.getByTestId(section)).toBeInTheDocument();
    }
  });

  it("renders sections in the order returned by getLandingPage", async () => {
    mockedGetLandingPage.mockResolvedValue(page);
    mockedGetSettings.mockResolvedValue(settings);

    render(await Home());

    const renderedSections = screen
      .getAllByTestId(
        /^(hero|proof|services|not-sure|work|process|about|testimonials|faqs|contact)$/,
      )
      .map((element) => element.getAttribute("data-testid"));

    expect(renderedSections).toEqual([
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
    ]);
  });

  it("passes the correct section data to each component", async () => {
    mockedGetLandingPage.mockResolvedValue(page);
    mockedGetSettings.mockResolvedValue(settings);

    render(await Home());

    expect(screen.getByTestId("hero")).toHaveAttribute(
      "data-heading",
      "Hero heading",
    );

    expect(screen.getByTestId("services")).toHaveAttribute(
      "data-heading",
      "Services heading",
    );

    expect(screen.getByTestId("work")).toHaveAttribute(
      "data-heading",
      "Work heading",
    );

    expect(screen.getByTestId("contact")).toHaveAttribute(
      "data-heading",
      "Contact heading",
    );
  });

  it("passes contact information and privacy notice to the Contact component", async () => {
    mockedGetLandingPage.mockResolvedValue(page);
    mockedGetSettings.mockResolvedValue(settings);

    render(await Home());

    const contact = screen.getByTestId("contact");

    expect(contact).toHaveAttribute("data-email", "hello@example.com");
    expect(contact).toHaveAttribute("data-privacy-path", "/privacy");
  });

  it("calls notFound when there are no published sections", async () => {
    mockedGetLandingPage.mockResolvedValue({
      sections: [],
    } as unknown as LandingPage);

    mockedGetSettings.mockResolvedValue(settings);

    await expect(Home()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockedNotFound).toHaveBeenCalledOnce();
  });
});
