import "server-only"

import { cacheLife } from "next/cache"

import { toDashboardData, type DashboardData } from "./dashboard-map"
import type { components } from "./schema"
import { authedRequest } from "./server"

export type {
  ActivityOverview,
  DashboardData,
  EnquiryOverview,
  PipelineCounts,
  ReviewItem,
  SectionCount,
  StaffOverview,
} from "./dashboard-map"

type DashboardSummary = components["schemas"]["DashboardSummary"]

/**
 * The dashboard summary from the aggregate endpoint.
 *
 * Enquiries, staff, activity and recent activity come back null for an Editor;
 * the endpoint enforces the role, so the page only has to render what it gets.
 */
export async function loadDashboard(): Promise<DashboardData> {
  // Private cache: session-scoped, reused by the client router for the stale window.
  "use cache: private"
  cacheLife({ stale: 300 })

  const summary = await authedRequest<DashboardSummary>("/admin/dashboard")

  return toDashboardData(summary)
}
