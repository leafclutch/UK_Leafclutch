import { Activity, ArrowUpRight, UserRound } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import activityImage from "@/components/icons/dashboard_activity.webp"
import { CountUp } from "@/components/shared/count-up"
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { BentoTile } from "@/features/dashboard/bento-tile"
import type { ActivityOverview } from "@/lib/api/dashboard"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

const AVATAR_LIMIT = 5

const AVATAR_GRADIENTS = [
  "from-violet-500 to-fuchsia-600",
  "from-sky-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
] as const

const pluralize = (n: number, word: string) => (n === 1 ? word : `${word}s`)

export function ActivityStats({ activity }: { activity: ActivityOverview }) {
  const edits = Math.max(0, activity.edits)
  const contributors = Math.max(0, activity.contributors)
  const lastChange = activity.lastChange || "None yet"

  const shown = Math.min(contributors, AVATAR_LIMIT)
  const overflow = contributors - shown

  return (
    <BentoTile
      icon={Activity}
      tone="success"
      label="Activity"
      title="Activity"
      description="Edits and contributors in the last 30 days."
      className="md:col-span-6 lg:col-span-4"
      action={
        <Link
          href="/audit"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-mr-2 hover:bg-primary/10 hover:text-primary active:bg-primary/15 dark:hover:bg-primary/20",
          )}
        >
          Audit log
          <ArrowUpRight aria-hidden="true" />
        </Link>
      }
      bodyClassName="flex flex-col p-0"
    >
      <div className="relative flex items-end justify-between gap-3 overflow-hidden bg-gradient-to-br from-primary/[0.09] via-primary/[0.045] to-transparent px-5 pt-4 pb-4">
        <div className="relative z-10 min-w-0">
          <p className="flex items-baseline gap-1.5">
            <CountUp
              value={edits}
              className="text-7xl leading-[0.9] font-black tracking-[-0.04em] text-foreground tabular-nums"
            />
            <span className="text-xl font-medium text-foreground/60">
              {pluralize(edits, "edit")}
            </span>
          </p>
        </div>

        <Image
          src={activityImage}
          alt=""
          aria-hidden="true"
          width={160}
          height={160}
          className="pointer-events-none -mr-4 -mb-6 size-40 shrink-0 object-contain select-none sm:size-36"
        />
      </div>

      <dl className="grid grid-cols-[1.4fr_auto_1fr] items-center gap-4 border-t border-border/60 px-5 py-3.5 text-sm">
        <div className="min-w-0">
          <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Contributors
          </dt>
          <dd className="mt-1.5 flex items-center gap-2">
            {contributors === 0 ? (
              <span className="text-sm text-muted-foreground">None yet</span>
            ) : (
              <>
                <AvatarGroup aria-hidden="true">
                  {Array.from({ length: shown }, (_, i) => (
                    <Avatar key={i} size="sm" className="shadow-sm ring-2 ring-background">
                      <AvatarFallback
                        className={cn(
                          "bg-gradient-to-br text-white",
                          AVATAR_GRADIENTS[i % AVATAR_GRADIENTS.length],
                        )}
                      >
                        <UserRound className="size-3" strokeWidth={2.25} />
                      </AvatarFallback>
                    </Avatar>
                  ))}
                  {overflow > 0 && (
                    <AvatarGroupCount className="min-w-6 bg-primary/10 px-1.5 text-[10px] font-medium text-primary tabular-nums">
                      +{overflow}
                    </AvatarGroupCount>
                  )}
                </AvatarGroup>
                <span className="text-xl font-black text-foreground tabular-nums">
                  {contributors}
                </span>
              </>
            )}
          </dd>
        </div>

        <div aria-hidden="true" className="h-11 w-px bg-border/70" />

        <div className="min-w-0">
          <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Last change
          </dt>
          <dd className="mt-1.5 truncate text-base font-medium text-foreground">{lastChange}</dd>
        </div>
      </dl>
    </BentoTile>
  )
}
