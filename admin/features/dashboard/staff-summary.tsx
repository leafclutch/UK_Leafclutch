"use client"

import { Users } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { BentoTile } from "@/features/dashboard/bento-tile"
import { useActionToast } from "@/hooks/use-action-toast"
import { resendInviteAction } from "@/lib/actions/users"
import type { StaffOverview } from "@/lib/api/dashboard"
import { cn } from "@/lib/utils"

/** Staff headcount, two-step coverage and the invites still waiting to be accepted. */
export function StaffSummary({ staff }: { staff: StaffOverview }) {
  const { trackResult } = useActionToast()
  const [pending, setPending] = useState<string | null>(null)
  const coverage = staff.active > 0 ? Math.round((staff.mfaEnrolled / staff.active) * 100) : 0

  async function resend(invite: StaffOverview["invites"][number]) {
    if (pending) return
    setPending(invite.id)

    await trackResult(resendInviteAction({ id: invite.id, path: "/" }), {
      pending: "Resending invitation…",
      success: `Invitation resent to ${invite.email}.`,
    })

    setPending(null)
  }

  return (
    <BentoTile
      label={`Staff: ${staff.active} active`}
      icon={Users}
      tone="success"
      title="Staff & access"
      description="Who can get in, and who is still invited."
      className="md:col-span-6 lg:col-span-4"
      action={
        <Link
          href="/users"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          Manage
        </Link>
      }
      bodyClassName="flex flex-col p-4"
    >
      <div className="flex items-center gap-4">
        <div className="relative w-[132px] shrink-0">
          <svg viewBox="0 0 100 58" className="w-full" aria-hidden="true">
            <path
              d="M8 50a42 42 0 0 1 84 0"
              pathLength={100}
              fill="none"
              strokeWidth={16}
              strokeLinecap="round"
              className="stroke-muted"
            />
            <path
              d="M8 50a42 42 0 0 1 84 0"
              pathLength={100}
              fill="none"
              strokeWidth={16}
              strokeLinecap="round"
              strokeDasharray={`${coverage} 100`}
              className="stroke-success"
            />
          </svg>
          <p className="absolute inset-x-0 bottom-0 text-center text-xl font-semibold tabular-nums">
            {coverage}%
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Two-step coverage</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums">
            {staff.mfaEnrolled}
            <span className="text-sm font-normal text-muted-foreground"> / {staff.active}</span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">enrolled in 2FA</p>
        </div>
      </div>

      <div className="mt-4 min-h-0 flex-1">
        {staff.invites.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pending invites.</p>
        ) : (
          <ul className="space-y-1.5">
            {staff.invites.map((invite) => (
              <li
                key={invite.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-warning/[0.07] px-3 py-2 ring-1 ring-warning/15 ring-inset"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{invite.email}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {invite.role} · expires {invite.expires}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={pending === invite.id}
                  onClick={() => resend(invite)}
                >
                  {pending === invite.id ? "Sending…" : "Resend"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BentoTile>
  )
}
