import { type NextRequest, NextResponse } from "next/server"

import { describeApiError, isApiError } from "@/lib/api/errors"
import { exportEnquiries, type EnquiryExportQuery } from "@/lib/api/enquiries"
import type { EnquiryStatus } from "@/lib/api/types"
import { requireApiSessionUser } from "@/lib/auth/server"

const STATUSES: readonly EnquiryStatus[] = ["New", "In progress", "Closed"]

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiSessionUser()

    if (user.role !== "admin") {
      return NextResponse.json(
        { error: { code: "forbidden", message: "Only admins can export enquiries." } },
        { status: 403 },
      )
    }

    const params = request.nextUrl.searchParams
    const status = params.get("status")
    const query: EnquiryExportQuery = {
      status: STATUSES.find((entry) => entry === status),
      q: params.get("q") || undefined,
      from: params.get("from") || undefined,
      to: params.get("to") || undefined,
    }

    const { text, filename } = await exportEnquiries(query)

    return new NextResponse(text, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    const presentation = describeApiError(error)

    // Keep the real status (401/403/503…) so the caller can tell a dead session
    // from a failed export; only an unknown fault becomes 503.
    const status = isApiError(error) && error.status >= 400 ? error.status : 503

    return NextResponse.json(
      { error: { code: presentation.kind, message: presentation.description } },
      { status },
    )
  }
}
