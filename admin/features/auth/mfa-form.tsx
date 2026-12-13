"use client"

import { ArrowLeft, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react"
import Image from "next/image"
import { useState } from "react"
import { InlineAlert } from "@/components/shared/inline-alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { OtpInput } from "@/features/auth/otp-input"

function blankCode(): string[] {
  return Array(6).fill("")
}

type MfaFormProps = {
  email?: string
  qrCode?: string
  secret?: string
  busy: boolean
  error: string | null
  onSubmit: (code: string) => void
  onBack?: () => void
  backLabel?: string
  /** Label for step 1; differs when the form is reused outside sign-in. */
  firstStepLabel?: string
}

/**
 * Shared authenticator step: first-time enrolment shows the QR and secret,
 * later sign-ins only ask for the six digits. Submitting the sixth digit is
 * the submit action.
 */
export function MfaForm({
  email,
  qrCode,
  secret,
  busy,
  error,
  onSubmit,
  onBack,
  backLabel = "Use a different account",
  firstStepLabel = "Sign in",
}: MfaFormProps) {
  const [code, setCode] = useState<string[]>(blankCode)
  const enrolling = Boolean(qrCode)

  function submit(value: string) {
    if (busy) return
    onSubmit(value)
  }

  return (
    <Dialog
      open
      modal
      onOpenChange={(next) => {
        // Escape and any dismissal leave the step, so a user without their
        // authenticator is not trapped when the screen offers a way back.
        if (!next) onBack?.()
      }}
    >
      <DialogContent showCloseButton={false} className="max-w-md gap-5 p-7 sm:p-8">
        <div
          role="group"
          aria-label="Step 2 of 2: verification"
          className="flex items-center justify-center gap-2 text-xs font-medium"
        >
          <span aria-hidden="true" className="flex items-center gap-1.5 text-muted-foreground">
            <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[11px] tabular-nums">
              1
            </span>
            {firstStepLabel}
          </span>
          <span aria-hidden="true" className="h-px w-6 bg-border" />
          <span aria-hidden="true" className="flex items-center gap-1.5 text-primary">
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">
              2
            </span>
            Verification
          </span>
        </div>

        <div className="relative mx-auto size-14">
          <span aria-hidden="true" className="absolute -inset-5 rounded-full bg-muted/50 blur-lg" />
          <span
            aria-hidden="true"
            className="absolute -inset-3 rounded-full border border-border/70"
          />
          <div className="relative flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border">
            <KeyRound aria-hidden="true" className="size-6" />
          </div>
        </div>

        <div className="grid gap-2 text-center">
          <DialogTitle className="text-xl font-semibold tracking-[-0.02em]">
            {enrolling ? "Set up two-step verification" : "Two-step verification"}
          </DialogTitle>
          <DialogDescription className="text-[15px] leading-relaxed">
            {enrolling
              ? email
                ? `Add ${email} to your authenticator app before continuing.`
                : "Add this account to your authenticator app before continuing."
              : email
                ? `Enter the six-digit code for ${email}.`
                : "Enter the six-digit code from your authenticator app."}
          </DialogDescription>
        </div>

        {qrCode ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border bg-muted/30 p-5 text-center">
            <Image
              src={qrCode}
              alt="QR code for the Leafclutch staff authenticator"
              width={168}
              height={168}
              unoptimized
              className="size-42 rounded-lg bg-white p-2"
            />
            <div className="max-w-sm">
              <p className="text-sm font-medium">Scan with your authenticator app</p>
              <p
                className="mt-2 rounded-xl bg-card px-3 py-2 font-mono text-sm break-all select-all"
                aria-label="Manual setup key"
              >
                {secret}
              </p>
              <p className="mt-2 text-sm text-pretty text-muted-foreground">
                Then enter the six-digit code it shows.
              </p>
            </div>
          </div>
        ) : null}

        <form
          noValidate
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault()
            submit(code.join(""))
          }}
          className="flex flex-col gap-5"
        >
          <OtpInput
            value={code}
            onChange={(next) => {
              setCode(next)
            }}
            onComplete={submit}
            disabled={busy}
            invalid={Boolean(error)}
            describedBy={error ? "auth-error" : undefined}
          />

          {error ? <InlineAlert id="auth-error">{error}</InlineAlert> : null}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                Verifying…
              </>
            ) : (
              <>
                <ShieldCheck aria-hidden="true" className="size-4" />
                Verify and continue
              </>
            )}
          </Button>

          {onBack ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={onBack}
              disabled={busy}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              {backLabel}
            </Button>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  )
}
