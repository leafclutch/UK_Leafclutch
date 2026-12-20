import type { components } from "./schema";

type S = components["schemas"];

export type SiteSettings = S["SiteSettingsPublic"];
export type Landing = S["Landing"];
export type LegalPage = S["LegalPage"];
export type EnquiryCreate = S["EnquiryCreate"];
export type EnquiryCreated = S["EnquiryCreated"];
export type ApiErrorBody = S["ErrorResponse"];