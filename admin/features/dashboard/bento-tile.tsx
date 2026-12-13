import type { LucideIcon } from "lucide-react"
import Image, { type StaticImageData } from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

import { CountUp } from "@/components/shared/count-up"
import type { Tone } from "@/lib/tone"
import { toneChip, toneGlow, toneRichGlow, toneText } from "@/lib/tone"
import { cn } from "@/lib/utils"

/**
 * Bento tiles. One tile holds one job, its size carries the priority, and every
 * tile is a labelled region so a screen-reader user gets the same map as the
 * layout. Tiles never nest; the tile is the card.
 */
export function BentoTile({
  label,
  icon: Icon,
  tone,
  title,
  description,
  action,
  className,
  bodyClassName,
  children,
}: {
  /** Accessible name for the region, including the signal (for example the count). */
  label: string
  icon: LucideIcon
  tone: Tone
  title: string
  description?: string
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <section
      role="region"
      aria-label={label}
      className={cn(
        "@container relative isolate flex min-h-[150px] flex-col overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-border/50 ring-inset",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0", toneGlow[tone])}
      />
      <header className="relative flex flex-wrap items-start gap-x-3 gap-y-4 border-b border-border/50 px-5 py-4">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-current/10 ring-inset",
            toneChip[tone],
          )}
        >
          <Icon aria-hidden="true" className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-primary">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action}
      </header>
      <div className={cn("relative min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  )
}

type MetricVariant = "light" | "dark" | "green"

const SURFACES: Record<MetricVariant, string> = {
  light: "bg-card ring-border/50",
  dark: "bg-[linear-gradient(150deg,#111b2e_0%,#060a12_100%)] text-white ring-white/10",
  green: "bg-[linear-gradient(150deg,#0d7a4b_0%,#03301f_100%)] text-white ring-white/10",
}

/** A compact metric tile: one figure, its label and a way through. */
export function MetricTile({
  href,
  icon: Icon,
  image,
  tone,
  label,
  value,
  note,
  variant = "light",
  className,
}: {
  href: string
  /** Fallback mark when the tile has no illustration. */
  icon?: LucideIcon
  /** A 3D illustration that replaces the icon. */
  image?: StaticImageData
  tone: Tone
  label: string
  value: number
  note: string
  /** Rich surfaces make a metric pop out of the light grid. */
  variant?: MetricVariant
  className?: string
}) {
  const rich = variant !== "light"
  const glow =
    variant === "dark"
      ? toneRichGlow[tone]
      : variant === "green"
        ? toneRichGlow.success
        : toneGlow[tone]

  return (
    <Link
      href={href}
      aria-label={`${label}: ${value}. ${note}`}
      className={cn(
        "group relative isolate flex min-h-[150px] flex-col justify-center gap-3 overflow-hidden rounded-2xl p-5 shadow-card ring-1 transition-[box-shadow,transform] duration-200 outline-none ring-inset hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-ring/40",
        SURFACES[variant],
        rich
          ? "surface-noise hover:shadow-[0_30px_56px_-28px_rgb(2_14_63/0.6)]"
          : "hover:shadow-raised",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-200 group-hover:opacity-90",
          glow,
        )}
      />
      <div className={cn("relative z-10 flex items-start justify-between gap-3", image && "pr-24")}>
        <p className={cn("text-sm font-medium", rich ? "text-white/65" : "text-muted-foreground")}>
          {label}
        </p>
        {Icon && !image ? (
          <Icon aria-hidden="true" className="absolute top-0 right-0 size-20" />
        ) : null}
      </div>
      {image ? (
        <Image
          src={image}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute top-1 right-2 z-10 size-24 [transform:perspective(800px)_rotateX(8deg)_rotateY(-12deg)] drop-shadow-[0_16px_18px_rgb(2_14_63/0.3)] sm:size-28"
        />
      ) : null}
      <div className="relative z-10">
        <p
          className={cn(
            "text-[40px] leading-none font-black tracking-[-0.04em] tabular-nums",
            rich ? "text-white" : toneText[tone],
          )}
        >
          <CountUp value={value} />
        </p>
        <p className={cn("mt-1.5 text-sm", rich ? "text-white/55" : "text-muted-foreground")}>
          {note}
        </p>
      </div>
    </Link>
  )
}
