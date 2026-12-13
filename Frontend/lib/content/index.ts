import { cacheLife } from "next/cache";
import {
  getLandingPage as getApiLandingPage,
  getSettings as getApiSettings,
} from "./mapper";
import type { LandingPage, SiteSettings } from "@/types/content";
import {
  getLegalPage as getApiLegalPage,
  getSite as getApiSite,
} from "@/lib/api/public";
import type { LegalPage } from "@/lib/api/types";

export async function getLandingPage(): Promise<LandingPage> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });

  return await getApiLandingPage();
}

export async function getSettings(): Promise<SiteSettings | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });

  return await getApiSettings();
}

export async function getPublishedLegalPage(
  path: string,
): Promise<LegalPage | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });

  const settings = await getApiSite();

  if (!settings) return null;

  const legalPage = settings.legal_pages.find(
    (legalPage) => legalPage.path === path,
  );

  if (!legalPage) return null;

  return await getApiLegalPage(legalPage.key);
}
