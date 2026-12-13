import "server-only"

import { createHash } from "node:crypto"
import { apiRequest } from "@/lib/api/http"
import { clientIp } from "@/lib/auth/route-helpers"

export type AuthAuditEvent = "sign_in_failed" | "sign_out" | "password_reset"

function hashEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex")
}

export function requestMetadata(request: Request): {
  ip: string
  userAgent: string | null
} {
  // Use the trusted proxy hop, never the client-settable first X-Forwarded-For.
  const ip = clientIp(request)
  const userAgent = request.headers.get("user-agent")?.slice(0, 512) || null

  return { ip, userAgent }
}

/**
 * Audit through FastAPI's secret-protected endpoint. Never send the raw email:
 * the backend stores only the hash and a fixed summary.
 */
export async function recordAuthAudit(input: {
  event: AuthAuditEvent
  email: string
  userId?: string | null
  request: Request
}): Promise<void> {
  const secret = process.env.BFF_SHARED_SECRET
  if (!secret) return

  const { ip, userAgent } = requestMetadata(input.request)

  try {
    await apiRequest("/auth/audit", {
      method: "POST",
      bffSecret: secret,
      body: {
        event: input.event,
        email_hash: hashEmail(input.email),
        user_id: input.userId ?? null,
        ip,
        user_agent: userAgent,
      },
    })
  } catch {
    // An audit failure must not block the auth flow; the backend logs its own.
  }
}
