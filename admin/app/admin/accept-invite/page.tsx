import type { Metadata } from "next"
import { isApiError } from "@/lib/api/errors"
import { apiRequest } from "@/lib/api/http"
import type { Invite } from "@/lib/api/types"
import { AcceptInviteScreen } from "@/features/auth/accept-invite-screen"
import { InviteNotice } from "@/features/auth/invite-notice"
import { getSupabaseConfig } from "@/lib/auth/env"
import { readInviteToken } from "@/lib/auth/server"

export const metadata: Metadata = { title: "Accept invitation" }

export const instant = false

export default async function Page() {
  if (!getSupabaseConfig()) return <InviteNotice state="unconfigured" />

  const token = await readInviteToken()

  if (!token) return <InviteNotice state="missing" />

  let invite: Invite

  try {
    invite = await apiRequest<Invite>(`/auth/invites/${encodeURIComponent(token)}`)
  } catch (error) {
    if (isApiError(error)) {
      if (error.status === 404) return <InviteNotice state="invalid" />
      if (error.status === 410) return <InviteNotice state="expired" />
    }

    return <InviteNotice state="unavailable" />
  }

  if (invite.accepted_at) return <InviteNotice state="accepted" />

  return <AcceptInviteScreen invite={invite} />
}
