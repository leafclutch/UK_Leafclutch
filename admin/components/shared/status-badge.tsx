import { Badge } from "@/components/ui/badge"
import type { ContentStatus } from "@/lib/types/content"
import type { Tone } from "@/lib/tone"
import { toneSoft } from "@/lib/tone"
import { cn } from "@/lib/utils"

const styles: Record<ContentStatus, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "violet" },
  in_review: { label: "In review", tone: "warning" },
  published: { label: "Published", tone: "success" },
  unpublished: { label: "Unpublished", tone: "info" },
  archived: { label: "Archived", tone: "neutral" },
}

export function StatusBadge({ status, className }: { status: ContentStatus; className?: string }) {
  const style = styles[status]

  return (
    <Badge variant="outline" className={cn("gap-2 font-medium", toneSoft[style.tone], className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {style.label}
    </Badge>
  )
}
