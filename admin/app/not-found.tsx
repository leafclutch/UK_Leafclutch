import type { Metadata } from "next"
import { LayoutDashboard, LogIn } from "lucide-react"
import Link from "next/link"
import { CentredCard } from "@/components/shared/centred-card"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <CentredCard>
      <p className="mt-8 text-sm font-medium tracking-[0.12em] text-muted-foreground uppercase">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">Page not found</h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
        That address does not exist in the admin panel. Check the link or head back to the
        dashboard.
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <Button nativeButton={false} render={<Link href="/" />} size="lg">
          <LayoutDashboard aria-hidden="true" className="size-4" />
          Back to the dashboard
        </Button>
        <Button nativeButton={false} render={<Link href="/login" />} variant="ghost" size="lg">
          <LogIn aria-hidden="true" className="size-4" />
          Sign in
        </Button>
      </div>
    </CentredCard>
  )
}
