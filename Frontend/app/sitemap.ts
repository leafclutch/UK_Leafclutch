import type { MetadataRoute } from "next";
import { getPublishedLegalPage, getSettings } from "@/lib/content";

function getSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("NEXT_PUBLIC_SITE_URL is not set");
    }
    return "http://localhost:3000";
  }
  return url;
}
  
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const settings = await getSettings();

  if (!settings) {
    return [{ url: new URL("/", siteUrl).toString() }];
  }

  const legalPages = await Promise.all(
    settings.data.legal_pages.map(async (page) => {
      const publishedPage = await getPublishedLegalPage(page.path);

      return publishedPage
        ? { url: new URL(page.path, siteUrl).toString() }
        : null;
    }),
  );

  return [
    { url: new URL("/", siteUrl).toString() },
    ...legalPages.filter((page) => page !== null),
  ];
}
