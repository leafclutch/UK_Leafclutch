import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Landing as ApiLanding,
  LegalPage as ApiLegalPage,
  SiteSettings as ApiSiteSettings,
} from "@/lib/api/types";
import { ApiError } from "@/lib/api/errors";
import {
  getLanding,
  getLegalPage,
  getSite,
} from "@/lib/api/public";
import {
  getLandingPage,
  getPublishedLegalPage,
  getSettings,
} from "@/lib/content";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock("@/lib/api/public", () => ({
  getLanding: vi.fn(),
  getLegalPage: vi.fn(),
  getSite: vi.fn(),
}));

const landing = {
  seo: { meta_title: "Published landing title" },
  sections: [
    {
      key: "hero",
      position: 1,
      payload: {
        section_key: "hero",
        headline: "Published landing headline",
      },
    },
  ],
  services: [],
  featured_projects: [],
  proof_figures: [],
  testimonials: [],
  client_logos: [],
  faqs: [],
} satisfies ApiLanding;

const siteSettings = {
  legal_name: "Published Example Ltd",
  country_of_incorporation: "United Kingdom",
  geographic_address: "London",
  contact_email: "hello@example.com",
  working_hours: [],
  footer_links: [],
  legal_pages: [
    {
      key: "privacy",
      slug: "privacy",
      title: "Privacy notice",
      path: "/privacy",
    },
  ],
  privacy_notice: null,
  seo_defaults: {
    meta_title: "Published site title",
  },
} satisfies ApiSiteSettings;

const legalPage = {
  key: "privacy",
  slug: "privacy",
  title: "Privacy notice",
  body: "Published legal content.",
  version_number: 1,
  effective_on: "2026-01-01",
} satisfies ApiLegalPage;

const mockedGetLanding = vi.mocked(getLanding);
const mockedGetLegalPage = vi.mocked(getLegalPage);
const mockedGetSite = vi.mocked(getSite);

function createApiError() {
  return new ApiError({
    status: 0,
    code: "network_error",
    message: "Could not reach the server.",
  });
}

describe("content facade", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns mapped landing content from the API", async () => {
    mockedGetLanding.mockResolvedValue(landing);

    const result = await getLandingPage();

    expect(mockedGetLanding).toHaveBeenCalledOnce();
    expect(result.seo.meta_title).toBe("Published landing title");
    expect(result.sections[0]).toMatchObject({
      key: "hero",
      data: { heading: "Published landing headline" },
    });
  });

  it("propagates landing API errors", async () => {
    const error = createApiError();
    mockedGetLanding.mockRejectedValue(error);

    await expect(getLandingPage()).rejects.toBe(error);
  });

  it("returns mapped site settings when published", async () => {
    mockedGetSite.mockResolvedValue(siteSettings);

    const result = await getSettings();

    expect(mockedGetSite).toHaveBeenCalledOnce();
    expect(result?.data.company.legal_name).toBe("Published Example Ltd");
    expect(result?.data.seo_defaults.meta_title).toBe("Published site title");
  });

  it("returns null when site settings are unpublished", async () => {
    mockedGetSite.mockResolvedValue(null);

    await expect(getSettings()).resolves.toBeNull();
  });

  it("propagates settings API errors", async () => {
    const error = createApiError();
    mockedGetSite.mockRejectedValue(error);

    await expect(getSettings()).rejects.toBe(error);
  });

  it("returns the published legal page from the API", async () => {
    mockedGetSite.mockResolvedValue(siteSettings);
    mockedGetLegalPage.mockResolvedValue(legalPage);

    await expect(getPublishedLegalPage("/privacy")).resolves.toEqual(legalPage);
    expect(mockedGetLegalPage).toHaveBeenCalledWith("privacy");
  });

  it("returns null for legal pages when site settings are unavailable", async () => {
    mockedGetSite.mockResolvedValue(null);

    await expect(getPublishedLegalPage("/privacy")).resolves.toBeNull();
    expect(mockedGetLegalPage).not.toHaveBeenCalled();
  });

  it("returns null when the requested legal page is not listed", async () => {
    mockedGetSite.mockResolvedValue({
      ...siteSettings,
      legal_pages: [],
    });

    await expect(getPublishedLegalPage("/privacy")).resolves.toBeNull();
    expect(mockedGetLegalPage).not.toHaveBeenCalled();
  });

  it("returns null when the listed legal page is unpublished", async () => {
    mockedGetSite.mockResolvedValue(siteSettings);
    mockedGetLegalPage.mockResolvedValue(null);

    await expect(getPublishedLegalPage("/privacy")).resolves.toBeNull();
  });

  it("propagates legal-page API errors", async () => {
    const error = createApiError();
    mockedGetSite.mockResolvedValue(siteSettings);
    mockedGetLegalPage.mockRejectedValue(error);

    await expect(getPublishedLegalPage("/privacy")).rejects.toBe(error);
  });
});
