"use client"

import { Clock } from "lucide-react"
import { useEffect, useState } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const LONDON_TIME = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
  timeZoneName: "short",
})

/** Live London wall-clock time for the topbar. */
export function LondonClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <time
            dateTime={now.toISOString()}
            suppressHydrationWarning
            className="text-md hidden items-center gap-1.5 font-semibold whitespace-nowrap text-muted-foreground tabular-nums lg:inline-flex"
          >
            <Clock aria-hidden="true" className="size-4" />
            {LONDON_TIME.format(now)}
          </time>
        }
      />
      <TooltipContent>London time</TooltipContent>
    </Tooltip>
  )
}
