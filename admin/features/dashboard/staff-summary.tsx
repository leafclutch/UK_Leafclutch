"use client"

import { Loader, Send, UserPlus, Users, ArrowUpRight } from "lucide-react"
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
          <ArrowUpRight aria-hidden="true" />
        </Link>
      }
      bodyClassName="flex flex-col p-4"
    >
      <div className="flex items-center gap-3">
        <div className="relative w-20 shrink-0 @[22rem]:w-[132px]">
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
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Two-step coverage</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums">
            {staff.mfaEnrolled}
            <span className="text-sm font-normal text-muted-foreground"> / {staff.active}</span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">enrolled in 2FA</p>
        </div>
      </div>

      {/* shortcut: the invite list caps at two rows and scrolls; retune the height if the row layout changes */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3 border-t border-border/60 pt-4">
        {staff.invites.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="text-sm text-muted-foreground">No pending invites.</p>
            <Link
              href="/users?invite=1"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <UserPlus className="size-3.5" aria-hidden="true" />
              Invite people
            </Link>
          </div>
        ) : (
          <ul className="max-h-22 space-y-1.5 overflow-y-auto rounded-b-lg">
            {staff.invites.map((invite) => (
              <li
                key={invite.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 ring-inset"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{invite.email}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    Invited for {invite.role} · expires on {invite.expires}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={pending === invite.id}
                  onClick={() => resend(invite)}
                >
                  {pending === invite.id ? (
                    <Loader className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-3.5" aria-hidden="true" />
                  )}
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
