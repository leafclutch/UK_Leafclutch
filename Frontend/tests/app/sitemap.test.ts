import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { getPublishedLegalPage, getSettings } from "@/lib/content";
import type { SiteSettings } from "@/types/content";

vi.mock("@/lib/content", () => ({
  getPublishedLegalPage: vi.fn(),
  getSettings: vi.fn(),
}));

const mockedGetPublishedLegalPage = vi.mocked(getPublishedLegalPage);
const mockedGetSettings = vi.mocked(getSettings);

const settings = {
  data: {
    company: {
      legal_name: "Example Ltd",
      country_of_incorporation: "United Kingdom",
      geographic_address: "London",
    },
    contact: {
      email: "hello@example.com",
      working_hours: [],
    },
    footer_links: [],
    legal_pages: [
      {
        key: "privacy",
        slug: "privacy",
        title: "Privacy notice",
        path: "/privacy",
      },
      {
        key: "cookies",
        slug: "cookies",
        title: "Cookie policy",
        path: "/cookies",
      },
    ],
    privacy_notice: null,
    seo_defaults: {},
  },
} as SiteSettings;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://leafclutch.example");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sitemap", () => {
  it("includes the homepage and only published legal pages using the configured site URL", async () => {
    mockedGetSettings.mockResolvedValue(settings);
    mockedGetPublishedLegalPage.mockImplementation(async (path) =>
      path === "/privacy"
        ? {
            key: "privacy",
            slug: "privacy",
            title: "Privacy notice",
            body: "Published content.",
            version_number: 1,
            effective_on: "2026-01-01",
          }
        : null,
    );

    await expect(sitemap()).resolves.toEqual([
      { url: "https://leafclutch.example/" },
      { url: "https://leafclutch.example/privacy" },
    ]);
    expect(mockedGetPublishedLegalPage).toHaveBeenCalledWith("/privacy");
    expect(mockedGetPublishedLegalPage).toHaveBeenCalledWith("/cookies");
  });

  it("contains only the homepage when settings are unavailable", async () => {
    mockedGetSettings.mockResolvedValue(null);

    await expect(sitemap()).resolves.toEqual([
      { url: "https://leafclutch.example/" },
    ]);
    expect(mockedGetPublishedLegalPage).not.toHaveBeenCalled();
  });

  it("propagates settings API errors", async () => {
    const error = new Error("Settings API unavailable");
    mockedGetSettings.mockRejectedValue(error);

    await expect(sitemap()).rejects.toBe(error);
  });

  it("propagates legal-page API errors", async () => {
    const error = new Error("Legal API unavailable");
    mockedGetSettings.mockResolvedValue(settings);
    mockedGetPublishedLegalPage.mockRejectedValue(error);

    await expect(sitemap()).rejects.toBe(error);
  });
});
