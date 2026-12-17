"use client"

import { ArrowLeft, Eye, EyeOff, KeyRound, LoaderCircle, LogIn, Send } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { BrandWordmark } from "@/components/shared/brand-mark"
import { InlineAlert } from "@/components/shared/inline-alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MfaForm } from "@/features/auth/mfa-form"
import { safeNext } from "@/lib/auth/safe-next"

type Step = "credentials" | "mfa" | "enrol" | "request"

type AuthResponse = {
  step?: "done" | "mfa" | "enrol"
  email?: string
  qrCode?: string
  secret?: string
  error?: { message?: string }
}

const REASON_MESSAGES: Record<string, string> = {
  expired: "Your session expired. Sign in again.",
  idle: "You were signed out after 12 hours of inactivity.",
  mfa: "Enter your authenticator code to finish signing in.",
  forbidden: "You do not have access to that area.",
  confirm: "That confirmation link is no longer valid.",
}

function BrandLockup() {
  return (
    <div className="flex">
      <BrandWordmark className="h-10 w-auto sm:h-12" preload />
    </div>
  )
}

async function postAuth(path: string, body?: unknown): Promise<AuthResponse> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data = (await response.json().catch(() => null)) as AuthResponse | null

  if (!response.ok) {
    throw new Error(data?.error?.message ?? "Something went wrong. Try again.")
  }

  return data ?? {}
}

type SignInScreenProps = {
  reason?: string
  next?: string
  configured: boolean
  preview: boolean
}

export function SignInScreen({ reason, next, configured, preview }: SignInScreenProps) {
  const router = useRouter()
  const nextPath = safeNext(next)
  const [step, setStep] = useState<Step>("credentials")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [enrolment, setEnrolment] = useState<{ qrCode: string; secret: string } | null>(null)
  const [requestSent, setRequestSent] = useState(false)
  const [error, setError] = useState<string | null>(
    reason ? (REASON_MESSAGES[reason] ?? null) : null,
  )
  const [pending, setPending] = useState(false)

  function finish() {
    // Reset every field before leaving so the cached sign-in route does not
    // reappear after sign-out with the previous email or MFA modal still set.
    setStep("credentials")
    setEmail("")
    setPassword("")
    setEnrolment(null)
    setRequestSent(false)
    setError(null)
    router.replace(nextPath)
    router.refresh()
  }

  async function startEnrol() {
    const data = await postAuth("/api/auth/mfa/enrol")

    if (data.step === "mfa") {
      setStep("mfa")
      return
    }

    if (data.step === "done") {
      finish()
      return
    }

    if (data.qrCode && data.secret) {
      setEnrolment({ qrCode: data.qrCode, secret: data.secret })
      setStep("enrol")
      return
    }

    setError("The authenticator could not be set up. Try again.")
  }

  async function handleCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const address = email.trim()
    if (!address.includes("@")) {
      setError("Enter a valid email address.")
      return
    }
    if (password.length === 0) {
      setError("Enter your password.")
      return
    }

    setError(null)
    setPending(true)

    try {
      const data = await postAuth("/api/auth/sign-in", { email: address, password })

      if (data.step === "done") {
        finish()
        return
      }
      if (data.step === "mfa") {
        setStep("mfa")
        return
      }

      await startEnrol()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in failed. Try again.")
    } finally {
      setPending(false)
    }
  }

  async function verify(code: string) {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter all six digits from your authenticator app.")
      return
    }

    setError(null)
    setPending(true)

    try {
      const data = await postAuth("/api/auth/mfa/verify", { code })

      if (data.step === "enrol") {
        await startEnrol()
        return
      }

      finish()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That code was not accepted.")
    } finally {
      setPending(false)
    }
  }

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const address = email.trim()
    if (!address.includes("@")) {
      setError("Enter a valid email address.")
      return
    }

    setError(null)
    setPending(true)

    try {
      await postAuth("/api/auth/reset-password/request", { email: address })
      setRequestSent(true)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request failed. Try again.")
    } finally {
      setPending(false)
    }
  }

  async function previewSignIn() {
    if (pending) return

    setError(null)
    setPending(true)

    try {
      await postAuth("/api/auth/preview")
      finish()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Preview access failed.")
    } finally {
      setPending(false)
    }
  }

  function backToSignIn() {
    setStep("credentials")
    setRequestSent(false)
    setEnrolment(null)
    setError(null)
  }

  const heading = step === "request" ? "Reset your password" : "Sign in"

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 px-5 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl bg-card shadow-card lg:grid-cols-[minmax(0,1fr)_460px]">
        <aside className="m-3 hidden flex-col justify-between gap-12 rounded-2xl bg-muted/30 p-10 lg:flex">
          <BrandLockup />

          <div>
            <p className="text-sm font-medium tracking-[0.12em] text-muted-foreground uppercase">
              Content desk
            </p>
            <p className="mt-4 max-w-sm text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance">
              Everything the site says, in one place.
            </p>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-pretty text-muted-foreground">
              Draft, review and publish the pages, proof and policies behind leafclutch.co.uk.
            </p>
          </div>

          <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
            <li className="flex items-center gap-2.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-green" />
              Draft, review and publish
            </li>
            <li className="flex items-center gap-2.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-green" />
              Admin and Editor roles
            </li>
            <li className="flex items-center gap-2.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-green" />
              Every action in the audit log
            </li>
          </ul>
        </aside>

        <section className="p-7 sm:p-10">
          <div className="mb-8 lg:hidden">
            <BrandLockup />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-[28px]">
              {heading}
            </h1>
            <Badge variant="outline" className="border-dashed text-muted-foreground">
              Staff only
            </Badge>
          </div>

          {step === "credentials" ? (
            <>
              <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
                Use your Leafclutch staff account.
              </p>

              <form
                noValidate
                aria-busy={pending}
                onSubmit={handleCredentials}
                className="mt-8 flex flex-col gap-5"
              >
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    value={email}
                    aria-describedby={error ? "sign-in-error" : undefined}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setError(null)
                    }}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      className="pr-12"
                      value={password}
                      aria-describedby={error ? "sign-in-error" : undefined}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        setError(null)
                      }}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error ? <InlineAlert id="sign-in-error">{error}</InlineAlert> : null}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={pending || !configured}
                >
                  {pending ? (
                    <>
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin motion-reduce:animate-none"
                      />
                      Signing in…
                    </>
                  ) : (
                    <>
                      <LogIn aria-hidden="true" className="size-4" />
                      Continue
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setStep("request")
                    setError(null)
                  }}
                  disabled={!configured}
                >
                  <KeyRound aria-hidden="true" className="size-4" />
                  Forgotten your password?
                </Button>
              </form>
            </>
          ) : null}

          {step === "mfa" ? (
            <MfaForm
              email={email.trim()}
              busy={pending}
              error={error}
              onSubmit={verify}
              onBack={backToSignIn}
            />
          ) : null}

          {step === "enrol" && enrolment ? (
            <MfaForm
              email={email.trim()}
              qrCode={enrolment.qrCode}
              secret={enrolment.secret}
              busy={pending}
              error={error}
              onSubmit={verify}
              onBack={backToSignIn}
            />
          ) : null}

          {step === "request" ? (
            <>
              <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
                We will email a reset link if the address belongs to a staff account.
              </p>

              {requestSent ? (
                <div className="mt-8 flex flex-col gap-5">
                  <p
                    role="status"
                    className="rounded-lg bg-muted px-4 py-3 text-sm text-pretty text-muted-foreground"
                  >
                    Check your inbox. The link expires after one hour.
                  </p>
                  <Button type="button" size="lg" className="w-full" onClick={backToSignIn}>
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    Back to sign in
                  </Button>
                </div>
              ) : (
                <form
                  noValidate
                  aria-busy={pending}
                  onSubmit={handleRequest}
                  className="mt-8 flex flex-col gap-5"
                >
                  <div className="grid gap-2">
                    <Label htmlFor="reset-email">Email</Label>
                    <Input
                      id="reset-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoFocus
                      value={email}
                      aria-describedby={error ? "sign-in-error" : undefined}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setError(null)
                      }}
                    />
                  </div>

                  {error ? <InlineAlert id="sign-in-error">{error}</InlineAlert> : null}

                  <Button type="submit" size="lg" className="w-full" disabled={pending}>
                    {pending ? (
                      <>
                        <LoaderCircle
                          aria-hidden="true"
                          className="size-4 animate-spin motion-reduce:animate-none"
                        />
                        Sending…
                      </>
                    ) : (
                      <>
                        <Send aria-hidden="true" className="size-4" />
                        Send reset link
                      </>
                    )}
                  </Button>

                  <Button type="button" variant="ghost" className="w-full" onClick={backToSignIn}>
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    Back to sign in
                  </Button>
                </form>
              )}
            </>
          ) : null}

          {!configured ? (
            <div className="mt-8 rounded-lg border border-dashed bg-muted/30 p-4">
              <p className="text-sm font-medium">Authentication is not configured</p>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">
                Set <code className="font-mono">SUPABASE_URL</code> and{" "}
                <code className="font-mono">SUPABASE_PUBLISHABLE_KEY</code> on the server.
              </p>
              {preview ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 h-auto w-full py-3 whitespace-normal"
                  onClick={previewSignIn}
                  disabled={pending}
                >
                  <Eye aria-hidden="true" className="size-4" />
                  Preview the panel with sample data
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="mt-8 border-t pt-5 text-sm text-pretty text-muted-foreground">
              Every staff account uses two-step verification. Sign-ins are recorded in the audit
              log.
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
