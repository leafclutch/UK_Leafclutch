"use client"

import { RouteError } from "@/components/shared/route-error"

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="flex min-h-svh items-center justify-center px-5 py-10">
      <RouteError error={error} reset={reset} />
    </main>
  )
}
