"use client"

import { LoaderCircle, UserPlus } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { CentredCard } from "@/components/shared/centred-card"
import { InlineAlert } from "@/components/shared/inline-alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MfaForm } from "@/features/auth/mfa-form"

type Invite = {
  name: string
  email: string
  role: "Admin" | "Editor"
}

type AuthResponse = {
  step?: "done" | "mfa" | "enrol"
  qrCode?: string
  secret?: string
  error?: { message?: string }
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

type AcceptInviteScreenProps = {
  invite: Invite
}

type Step = "password" | "mfa" | "enrol"

export function AcceptInviteScreen({ invite }: AcceptInviteScreenProps) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [step, setStep] = useState<Step>("password")
  const [enrolment, setEnrolment] = useState<{ qrCode: string; secret: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function finish() {
    router.replace("/")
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

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    if (password.length < 12) {
      setError("Use a password of at least 12 characters.")
      return
    }
    if (password !== confirmation) {
      setError("The passwords do not match.")
      return
    }

    setError(null)
    setPending(true)

    try {
      const data = await postAuth("/api/auth/accept-invite", { password })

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
      setError(failure instanceof Error ? failure.message : "The invitation could not be accepted.")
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

  return (
    <CentredCard brand={false}>
      <p className="text-sm font-medium tracking-[0.12em] text-muted-foreground uppercase">
        Staff invitation
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">
        Welcome, {invite.name.split(" ")[0]}
      </h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
        Set a password for <span className="font-medium text-foreground">{invite.email}</span>. Your
        account is an {invite.role} account.
      </p>

      {step === "password" ? (
        <form noValidate onSubmit={handlePassword} className="mt-8 flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="new-password">Password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError(null)
              }}
            />
            <p className="text-sm text-muted-foreground">At least 12 characters.</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value)
                setError(null)
              }}
            />
          </div>

          {error ? <InlineAlert>{error}</InlineAlert> : null}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                Creating your account…
              </>
            ) : (
              <>
                <UserPlus aria-hidden="true" className="size-4" />
                Create account
              </>
            )}
          </Button>
        </form>
      ) : null}

      {step === "mfa" ? (
        <MfaForm
          email={invite.email}
          busy={pending}
          error={error}
          onSubmit={verify}
          onBack={() => router.push("/login")}
          backLabel="Back to sign in"
          firstStepLabel="Set password"
        />
      ) : null}

      {step === "enrol" && enrolment ? (
        <MfaForm
          email={invite.email}
          qrCode={enrolment.qrCode}
          secret={enrolment.secret}
          busy={pending}
          error={error}
          onSubmit={verify}
          onBack={() => router.push("/login")}
          backLabel="Back to sign in"
          firstStepLabel="Set password"
        />
      ) : null}
    </CentredCard>
  )
}
