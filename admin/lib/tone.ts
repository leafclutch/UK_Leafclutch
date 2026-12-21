/** Semantic colour roles. One tone per state keeps meaning stable across screens. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "violet"

/** Tinted surface for an icon chip or an illustration. */
export const toneChip: Record<Tone, string> = {
  neutral: "bg-primary/10 text-primary",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  violet: "bg-violet/10 text-violet",
}

/** The tone as text only, for figures and inline status. */
export const toneText: Record<Tone, string> = {
  neutral: "text-foreground",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  violet: "text-violet",
}

/** A soft top wash for record cards, tinted by the record's state. */
export const toneWash: Record<Tone, string> = {
  neutral: "from-muted/70 via-muted/20",
  info: "from-info/15 via-info/5",
  success: "from-success/15 via-success/5",
  warning: "from-warning/15 via-warning/5",
  danger: "from-destructive/15 via-destructive/5",
  violet: "from-violet/15 via-violet/5",
}

/** A soft badge: border, tint and readable text together. */
export const toneSoft: Record<Tone, string> = {
  neutral: "border-border bg-muted/60 text-muted-foreground",
  info: "border-info/20 bg-info/10 text-info",
  success: "border-success/20 bg-success/10 text-success",
  warning: "border-warning/20 bg-warning/10 text-warning",
  danger: "border-destructive/20 bg-destructive/10 text-destructive",
  violet: "border-violet/20 bg-violet/10 text-violet",
}

/** A faint corner glow for a card: colour that reads as depth, not decoration. */
export const toneGlow: Record<Tone, string> = {
  neutral:
    "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-primary)_7%,transparent),transparent_62%)]",
  info: "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-info)_10%,transparent),transparent_62%)]",
  success:
    "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-success)_10%,transparent),transparent_62%)]",
  warning:
    "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-warning)_10%,transparent),transparent_62%)]",
  danger:
    "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-destructive)_10%,transparent),transparent_62%)]",
  violet:
    "bg-[radial-gradient(130%_110%_at_100%_0%,color-mix(in_oklab,var(--color-violet)_10%,transparent),transparent_62%)]",
}

/** A coloured bloom for a dark surface, where a light tint would disappear. */
export const toneRichGlow: Record<Tone, string> = {
  neutral: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(148,163,184,0.24),transparent_62%)]",
  info: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(96,165,250,0.32),transparent_62%)]",
  success: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(52,211,153,0.3),transparent_62%)]",
  warning: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(251,191,36,0.3),transparent_62%)]",
  danger: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(248,113,113,0.3),transparent_62%)]",
  violet: "bg-[radial-gradient(120%_110%_at_100%_0%,rgba(167,139,250,0.34),transparent_62%)]",
}

/** A deep tone surface, for a stat cell that should pop out of a light tile. */
export const toneDeep: Record<Tone, string> = {
  neutral: "bg-[linear-gradient(150deg,#1b2434_0%,#090e17_100%)]",
  info: "bg-[linear-gradient(150deg,#0f2d52_0%,#061321_100%)]",
  success: "bg-[linear-gradient(150deg,#0c5a3b_0%,#032018_100%)]",
  warning: "bg-[linear-gradient(150deg,#6d3b06_0%,#1e1103_100%)]",
  danger: "bg-[linear-gradient(150deg,#5c1d1d_0%,#1d0707_100%)]",
  violet: "bg-[linear-gradient(150deg,#3b2568_0%,#130a25_100%)]",
}
