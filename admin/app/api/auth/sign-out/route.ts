import { NextResponse } from "next/server"
import { recordAuthAudit } from "@/lib/auth/audit"
import { getSupabaseConfig, previewEnabled } from "@/lib/auth/env"
import { requireSameOrigin } from "@/lib/auth/route-helpers"
import { clearAdminSession, readAdminSession } from "@/lib/auth/server"
import { createSupabaseServerClient } from "@/lib/auth/supabase/server"

export async function POST(request: Request) {
  const blocked = requireSameOrigin(request)
  if (blocked) return blocked

  const admin = await readAdminSession()

  if (!previewEnabled() && getSupabaseConfig()) {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase.auth.getSession()
    const email = data.session?.user.email

    if (email) {
      await recordAuthAudit({
        event: "sign_out",
        email,
        userId: admin?.sub ?? data.session?.user.id ?? null,
        request,
      })
    }

    await supabase.auth.signOut()
  }

  await clearAdminSession()

  return NextResponse.json({ ok: true })
}
