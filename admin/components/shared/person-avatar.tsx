import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

const GRADIENTS: readonly string[] = [
  "bg-linear-to-br from-[oklch(0.34_0.07_265)] to-[oklch(0.47_0.09_275)]",
  "bg-linear-to-br from-[oklch(0.33_0.05_150)] to-[oklch(0.46_0.07_142)]",
  "bg-linear-to-br from-[oklch(0.34_0.07_320)] to-[oklch(0.47_0.09_300)]",
  "bg-linear-to-br from-[oklch(0.36_0.06_55)] to-[oklch(0.48_0.08_72)]",
  "bg-linear-to-br from-[oklch(0.34_0.07_20)] to-[oklch(0.47_0.09_30)]",
  "bg-linear-to-br from-[oklch(0.32_0.04_215)] to-[oklch(0.45_0.06_230)]",
]

const SIZES = {
  sm: "size-7",
  default: "size-9",
  lg: "size-10",
} as const

function hashName(name: string): number {
  let hash = 0

  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1_000
  }

  return hash
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ""
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : ""

  return `${first}${last}`.toUpperCase() || "?"
}

/** A person's initials on a stable gradient, for tables, cards and headers. */
export function PersonAvatar({
  name,
  size = "default",
  className,
}: {
  name: string
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  return (
    // Avatar's data-size rules outrank a plain size class, so size the root here.
    <Avatar size="default" className={cn(SIZES[size], className)}>
      <AvatarFallback
        className={cn(
          "p-1 text-[13px] leading-none font-semibold tracking-tight whitespace-nowrap text-white",
          GRADIENTS[hashName(name) % GRADIENTS.length] ?? "",
        )}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
