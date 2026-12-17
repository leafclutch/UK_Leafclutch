"use client"

import Link from "next/link"
import { ArrowLeft, LayoutDashboard, LogIn, RefreshCw } from "lucide-react"
import { ErrorState } from "@/components/shared/error-state"
import { Button } from "@/components/ui/button"
import { apiErrorActionLabel, describeApiError } from "@/lib/api/errors"
import type { Tone } from "@/lib/tone"

const SIGN_IN_REASON = {
  idle: "idle",
  mfa: "mfa",
} as const

const ERROR_TONE: Record<ReturnType<typeof describeApiError>["kind"], Tone> = {
  unauthenticated: "warning",
  idle: "warning",
  mfa: "info",
  forbidden: "danger",
  not_found: "info",
  conflict: "warning",
  validation: "warning",
  rate_limited: "warning",
  unavailable: "warning",
  network: "warning",
  server: "danger",
  unknown: "danger",
}

export function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const view = describeApiError(error)
  const signInReason =
    view.kind === "idle" || view.kind === "mfa" ? SIGN_IN_REASON[view.kind] : "expired"

  return (
    <div className="mx-auto w-full max-w-2xl py-6 sm:py-10">
      <ErrorState
        title={view.title}
        description={view.description}
        reference={view.reference ?? error.digest}
        tone={ERROR_TONE[view.kind]}
        action={
          <>
            {view.action === "sign-in" ? (
              <Button
                nativeButton={false}
                render={<Link href={`/api/auth/session-error?reason=${signInReason}`} />}
                size="lg"
              >
                <LogIn aria-hidden="true" className="size-4" />
                {apiErrorActionLabel(view.action)}
              </Button>
            ) : null}

            {view.action === "retry" || view.action === "reload" ? (
              <Button type="button" size="lg" onClick={reset}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {apiErrorActionLabel(view.action)}
              </Button>
            ) : null}

            {view.action === "dashboard" ? (
              <Button nativeButton={false} render={<Link href="/" />} size="lg">
                <LayoutDashboard aria-hidden="true" className="size-4" />
                {apiErrorActionLabel(view.action)}
              </Button>
            ) : null}

            {view.action !== "dashboard" ? (
              <Button nativeButton={false} render={<Link href="/" />} variant="ghost" size="lg">
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back to the dashboard
              </Button>
            ) : null}
          </>
        }
      />
    </div>
  )
}
