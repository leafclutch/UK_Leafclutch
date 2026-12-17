import type { ApiPaths, Collection } from "./types"

type Query<T extends keyof ApiPaths, M extends keyof ApiPaths[T]> = ApiPaths[T][M] extends {
  parameters: { query?: infer Q }
}
  ? NonNullable<Q>
  : never

type ContentListQuery = Query<"/api/v1/admin/content/{collection}", "get">
type MediaListQuery = Query<"/api/v1/admin/media", "get">
type EnquiryListQuery = Query<"/api/v1/admin/enquiries", "get">
type AuditListQuery = Query<"/api/v1/admin/audit", "get">
type ApprovalListQuery = Query<"/api/v1/admin/approvals", "get">

const content = ["content"] as const
const media = ["media"] as const
const enquiries = ["enquiries"] as const
const users = ["users"] as const
const approvals = ["approvals"] as const
const audit = ["audit"] as const

/**
 * Query keys in one place so a mutation can invalidate exactly what changed.
 *
 * The last segment is always the filter object, so changing a filter starts a
 * new cache entry instead of overwriting the previous result.
 */
export const queryKeys = {
  content: {
    all: content,
    lists: () => [...content, "list"] as const,
    list: (collection: Collection, filters: ContentListQuery = {}) =>
      [...content, "list", collection, filters] as const,
    details: () => [...content, "detail"] as const,
    detail: (collection: Collection, id: string) => [...content, "detail", collection, id] as const,
    versions: (collection: Collection, id: string) =>
      [...content, "detail", collection, id, "versions"] as const,
    version: (collection: Collection, id: string, versionId: string) =>
      [...content, "detail", collection, id, "versions", versionId] as const,
  },
  media: {
    all: media,
    lists: () => [...media, "list"] as const,
    list: (filters: MediaListQuery = {}) => [...media, "list", filters] as const,
    detail: (id: string) => [...media, "detail", id] as const,
    signedUrl: (id: string) => [...media, "detail", id, "signed-url"] as const,
  },
  enquiries: {
    all: enquiries,
    lists: () => [...enquiries, "list"] as const,
    list: (filters: EnquiryListQuery = {}) => [...enquiries, "list", filters] as const,
    detail: (id: string) => [...enquiries, "detail", id] as const,
  },
  users: {
    all: users,
    lists: () => [...users, "list"] as const,
    list: () => [...users, "list"] as const,
    detail: (id: string) => [...users, "detail", id] as const,
    invites: () => [...users, "invites"] as const,
  },
  approvals: {
    all: approvals,
    lists: () => [...approvals, "list"] as const,
    list: (filters: ApprovalListQuery = {}) => [...approvals, "list", filters] as const,
  },
  audit: {
    all: audit,
    lists: () => [...audit, "list"] as const,
    list: (filters: AuditListQuery = {}) => [...audit, "list", filters] as const,
  },
  pickers: {
    all: ["pickers"] as const,
  },
  auth: {
    me: ["auth", "me"] as const,
  },
}
