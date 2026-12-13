import { apiFetch } from "./client";
import { ApiError } from "./errors";
import type { Landing, LegalPage, SiteSettings } from "./types";

// Fallback refresh in case the backend's revalidation hook isn't configured
const FALLBACK_REVALIDATE = 300; // seconds

export const CACHE_TAGS = {
  site: "site",
  landing: "landing",
  legal: (key: LegalPage["key"]) => `legal-${key}`,
};

// Returns null when nothing is published yet (the API sends 404)
export async function getSite(): Promise<SiteSettings | null> {
  try {
    return await apiFetch<SiteSettings>("/api/v1/public/site", {
      next: { revalidate: FALLBACK_REVALIDATE, tags: [CACHE_TAGS.site] },
    });
  } catch (err) {
    if (err instanceof ApiError && err.code === "not_found") return null;
    throw err;
  }
}

export async function getLanding(): Promise<Landing> {
  return apiFetch<Landing>("/api/v1/public/landing", {
    next: { revalidate: FALLBACK_REVALIDATE, tags: [CACHE_TAGS.landing] },
  });
}

export async function getLegalPage(
  key: LegalPage["key"],
): Promise<LegalPage | null> {
  try {
    return await apiFetch<LegalPage>(`/api/v1/public/legal/${key}`, {
      next: {
        revalidate: FALLBACK_REVALIDATE,
        tags: [CACHE_TAGS.legal(key)],
      },
    });
  } catch (err) {
    if (err instanceof ApiError && err.code === "not_found") return null;
    throw err;
  }
}