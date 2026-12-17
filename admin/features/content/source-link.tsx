import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** A link to the screen that owns a related record, styled as a quiet button. */
export function SourceLink({
  href,
  children,
  className,
}: {
  href: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), className)}>
      {children}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  )
}
