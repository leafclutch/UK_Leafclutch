import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";

import { generateMetadata, LegalPageContent } from "@/app/[slug]/page";

import { getPublishedLegalPage } from "@/lib/content";
import type { LegalPage } from "@/lib/api/types";

vi.mock("@/lib/content", () => ({
  getPublishedLegalPage: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
}));

vi.mock("@/components/ui/LegalDocument", () => ({
  default: ({
    title,
    body,
    effectiveOn,
  }: {
    title: string;
    body: string;
    effectiveOn: string;
  }) => (
    <div
      data-testid="legal-document"
      data-title={title}
      data-body={body}
      data-effective-on={effectiveOn}
    />
  ),
}));

const mockedGetPublishedLegalPage = vi.mocked(getPublishedLegalPage);
const mockedNotFound = vi.mocked(notFound);

const legalPage = {
  key: "privacy",
  slug: "privacy",
  title: "Privacy Notice",
  body: "# Privacy Notice\n\nHow we handle your data.",
  version_number: 2,
  effective_on: "2026-11-01",
  seo: {
    meta_title: "Privacy Notice | Leafclutch",
    meta_description: "Learn how we handle your personal data.",
  },
} satisfies LegalPage;

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();

  mockedNotFound.mockImplementation(() => {
    throw new Error("NEXT_NOT_FOUND");
  });
});

describe("Legal page", () => {
  describe("generateMetadata", () => {
    it("generates metadata using the legal page SEO fields", async () => {
      mockedGetPublishedLegalPage.mockResolvedValue(legalPage);

      const metadata = await generateMetadata({
        params: Promise.resolve({ slug: "privacy" }),
      });

      expect(mockedGetPublishedLegalPage).toHaveBeenCalledWith("/privacy");

      expect(metadata).toEqual({
        title: "Privacy Notice | Leafclutch",
        description: "Learn how we handle your personal data.",
      });
    });

    it("uses the legal page title when the SEO title is unavailable", async () => {
      mockedGetPublishedLegalPage.mockResolvedValue({
        ...legalPage,
        seo: undefined,
      });

      const metadata = await generateMetadata({
        params: Promise.resolve({ slug: "privacy" }),
      });

      expect(metadata.title).toBe("Privacy Notice");
      expect(metadata.description).toBeUndefined();
    });

    it("calls notFound when the requested legal page does not exist", async () => {
      mockedGetPublishedLegalPage.mockResolvedValue(null);

      await expect(
        generateMetadata({
          params: Promise.resolve({ slug: "unknown" }),
        }),
      ).rejects.toThrow("NEXT_NOT_FOUND");

      expect(mockedGetPublishedLegalPage).toHaveBeenCalledWith("/unknown");
      expect(mockedNotFound).toHaveBeenCalledOnce();
    });
  });

  describe("LegalPageContent", () => {
    it("renders the legal document with the correct content", async () => {
      mockedGetPublishedLegalPage.mockResolvedValue(legalPage);

      const content = await LegalPageContent({
        params: Promise.resolve({ slug: "privacy" }),
      });

      render(content);

      expect(mockedGetPublishedLegalPage).toHaveBeenCalledWith("/privacy");

      const document = screen.getByTestId("legal-document");

      expect(document).toHaveAttribute("data-title", "Privacy Notice");
      expect(document).toHaveAttribute(
        "data-body",
        "# Privacy Notice\n\nHow we handle your data.",
      );
      expect(document).toHaveAttribute("data-effective-on", "2026-11-01");
    });

    it("calls notFound when the requested legal page does not exist", async () => {
      mockedGetPublishedLegalPage.mockResolvedValue(null);

      await expect(
        LegalPageContent({
          params: Promise.resolve({ slug: "unknown" }),
        }),
      ).rejects.toThrow("NEXT_NOT_FOUND");

      expect(mockedNotFound).toHaveBeenCalledOnce();
    });
  });
});
