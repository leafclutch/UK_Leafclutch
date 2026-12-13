/**
 * Convenience aliases over the generated contract types.
 *
 * `schema.d.ts` is generated from `Backend/docs/openapi.yaml`; never edit it by
 * hand. Regenerate with `npm run types:api` after the contract changes.
 */

import type { components, paths } from "./schema"

export type ApiSchemas = components["schemas"]
export type ApiPaths = paths

export type Collection = ApiSchemas["Collection"]
export type ContentStatus = ApiSchemas["ContentStatus"]
export type ContentItemSummary = ApiSchemas["ContentItemSummary"]
export type ContentItemDetail = ApiSchemas["ContentItemDetail"]
export type ContentItemList = ApiSchemas["ContentItemList"]
export type ContentVersion = ApiSchemas["ContentVersion"]
export type ContentVersionSummary = ApiSchemas["ContentVersionSummary"]
export type ContentVersionList = ApiSchemas["ContentVersionList"]
export type ContentCreate = ApiSchemas["ContentCreate"]

export type SectionPayload = ApiSchemas["SectionPayload"]
export type PageSectionData = ApiSchemas["PageSectionData"]
export type ServiceData = ApiSchemas["ServiceData"]
export type ServiceCategoryData = ApiSchemas["ServiceCategoryData"]
export type ProjectData = ApiSchemas["ProjectData"]
export type ProofItemData = ApiSchemas["ProofItemData"]
export type ProofPayload = ApiSchemas["ProofPayload"]
export type FaqData = ApiSchemas["FaqData"]
export type LegalPageData = ApiSchemas["LegalPageData"]
export type ProductData = ApiSchemas["ProductData"]
export type SiteSettingsData = ApiSchemas["SiteSettingsData"]
export type ActionLink = ApiSchemas["ActionLink"]
export type WorkStage = ApiSchemas["WorkStage"]

export type Media = ApiSchemas["Media"]
export type MediaList = ApiSchemas["MediaList"]
export type MediaUploadRequest = ApiSchemas["MediaUploadRequest"]
export type MediaUploadResponse = ApiSchemas["MediaUploadResponse"]
export type MediaCompleteRequest = ApiSchemas["MediaCompleteRequest"]
export type MediaPatch = ApiSchemas["MediaPatch"]
export type SignedUrl = ApiSchemas["SignedUrl"]

export type EnquiryStatus = ApiSchemas["EnquiryStatus"]
export type EnquiryDetail = ApiSchemas["EnquiryDetail"]
export type EnquiryList = ApiSchemas["EnquiryList"]
export type EnquiryNote = ApiSchemas["EnquiryNote"]
export type EnquiryPatch = ApiSchemas["EnquiryPatch"]

export type AdminUser = ApiSchemas["AdminUser"]
export type AdminUserList = ApiSchemas["AdminUserList"]
export type Invite = ApiSchemas["Invite"]
export type AdminInvite = ApiSchemas["AdminInvite"]
/** The list endpoint derives a status the response does not carry; the client tags it. */
export type InviteStatus = "pending" | "accepted" | "expired" | "revoked"
export type AdminInviteWithStatus = AdminInvite & { status: InviteStatus }
export type InviteList = ApiSchemas["InviteList"]
export type InviteCreate = ApiSchemas["InviteCreate"]
export type UserPatch = ApiSchemas["UserPatch"]

export type Approval = ApiSchemas["Approval"]
export type ApprovalCreate = ApiSchemas["ApprovalCreate"]
export type ApprovalSummary = ApiSchemas["ApprovalSummary"]
export type AuditEntry = ApiSchemas["AuditEntry"]
export type AuditList = ApiSchemas["AuditList"]
export type UserSummary = ApiSchemas["UserSummary"]

export type AuthSessionResponse = ApiSchemas["AuthSessionResponse"]
export type SiteSettingsPublic = ApiSchemas["SiteSettingsPublic"]
