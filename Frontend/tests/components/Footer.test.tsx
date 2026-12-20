import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import Footer from "@/components/sections/Footer";
import { getLandingPage, getSettings } from "@/lib/content/index";
import type { LandingPage, SiteSettings } from "@/types/content";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
}));

vi.mock("@/lib/content/index", () => ({
  getLandingPage: vi.fn(),
  getSettings: vi.fn(),
}));

vi.mock("next/image", () => ({
  default: (props: {
    src: string;
    alt: string;
    width?: number;
    height?: number;
    sizes?: string;
    className?: string;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} className={props.className} />
  ),
}));

const mockedGetLandingPage = vi.mocked(getLandingPage);
const mockedGetSettings = vi.mocked(getSettings);

const landingPage = {
  sections: [
    {
      key: "services",
      data: {
        groups: [
          {
            items: [
              { id: "service-web", title: "Website development" },
              { id: "service-app", title: "Application development" },
            ],
          },
        ],
      },
    },
  ],
} as unknown as LandingPage;

const settings = {
  data: {
    company: {
      legal_name: "Example Ltd",
      country_of_incorporation: "United Kingdom",
      geographic_address: "42 Example Street",
      registration_number: "12345678",
      home_registry: "Companies House",
      vat_number: "GB123456789",
    },
    contact: {
      email: "hello@example.com",
      working_hours: [],
    },
    footer_links: [
      { label: "Contact", href: "/#contact" },
      { label: "Our work", href: "/#work" },
    ],
    legal_pages: [
      {
        key: "privacy",
        slug: "privacy",
        title: "Privacy notice",
        path: "/privacy",
      },
    ],
    privacy_notice: null,
    seo_defaults: {},
  },
} as SiteSettings;

beforeEach(() => {
  vi.resetAllMocks();
  mockedGetLandingPage.mockResolvedValue(landingPage);
  mockedGetSettings.mockResolvedValue(settings);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Footer", () => {
  it("renders company details, navigation, services, and published legal links", async () => {
    mockedGetSettings.mockResolvedValue(settings);

    render(await Footer());

    expect(screen.getByText(/Example Ltd/)).toBeInTheDocument();
    expect(screen.getByText(/42 Example Street, United Kingdom/)).toBeInTheDocument();
    expect(
      screen.getByText(/Companies House registration number/),
    ).toHaveTextContent("12345678");
    expect(screen.getByText(/VAT number/)).toHaveTextContent("GB123456789");

    const footerNavigation = screen.getByRole("navigation", {
      name: "Footer navigation",
    });
    expect(
      within(footerNavigation).getByRole("link", { name: "Contact" }),
    ).toHaveAttribute("href", "/#contact");
    expect(
      within(footerNavigation).getByRole("link", { name: "Our work" }),
    ).toHaveAttribute("href", "/#work");

    const servicesNavigation = screen.getByRole("navigation", {
      name: "Footer services",
    });
    expect(
      within(servicesNavigation).getByRole("link", {
        name: "Website development",
      }),
    ).toHaveAttribute("href", "/#services");
    expect(
      within(servicesNavigation).getByRole("link", {
        name: "Application development",
      }),
    ).toHaveAttribute("href", "/#services");

    const legalNavigation = screen.getByRole("navigation", { name: "Legal" });
    expect(
      within(legalNavigation).getByRole("link", { name: "Privacy notice" }),
    ).toHaveAttribute("href", "/privacy");
  });

  it("returns null when settings are unavailable", async () => {
    mockedGetSettings.mockResolvedValue(null);

    const footer = await Footer();

    expect(footer).toBeNull();
  });

  it("returns null and logs when landing content fails to load", async () => {
    const error = new Error("Landing API unavailable");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockedGetLandingPage.mockRejectedValue(error);

    const footer = await Footer();

    expect(footer).toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      "Failed to load footer content:",
      error,
    );
  });

  it("returns null and logs when site settings fail to load", async () => {
    const error = new Error("Settings API unavailable");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockedGetSettings.mockRejectedValue(error);

    const footer = await Footer();

    expect(footer).toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      "Failed to load footer content:",
      error,
    );
  });
});
