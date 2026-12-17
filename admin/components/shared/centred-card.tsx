import type { ReactNode } from "react"
import { BrandWordmark } from "@/components/shared/brand-mark"

/** The centred card used by auth results and error pages. */
export function CentredCard({ brand = true, children }: { brand?: boolean; children: ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 px-5 py-10">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 shadow-card">
        {brand ? <BrandWordmark className="h-9 w-auto" /> : null}
        {children}
      </div>
    </main>
  )
}
