import type { Metadata } from "next"
import { LayoutDashboard } from "lucide-react"
import Link from "next/link"
import { CentredCard } from "@/components/shared/centred-card"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "No access" }

export default function Page() {
  return (
    <CentredCard>
      <h1 className="mt-8 text-2xl font-semibold tracking-[-0.03em]">No access</h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
        Your account does not have permission for that area. The action was not performed and
        nothing was changed.
      </p>
      <Button nativeButton={false} render={<Link href="/" />} className="mt-6 w-full" size="lg">
        <LayoutDashboard aria-hidden="true" className="size-4" />
        Back to the dashboard
      </Button>
    </CentredCard>
  )
}
