import Link from "next/link"
import { LogIn } from "lucide-react"
import { CentredCard } from "@/components/shared/centred-card"
import { Button } from "@/components/ui/button"

type InviteNoticeState =
  "missing" | "invalid" | "expired" | "accepted" | "unconfigured" | "unavailable"

const COPY: Record<InviteNoticeState, { title: string; body: string }> = {
  missing: {
    title: "Invitation link incomplete",
    body: "Open the link from your invitation email again, or ask an Admin to resend it.",
  },
  invalid: {
    title: "Invitation not valid",
    body: "This link is not recognised. Ask an Admin to send a new invitation.",
  },
  expired: {
    title: "Invitation expired",
    body: "Invitations last seven days. Ask an Admin to send a new one.",
  },
  accepted: {
    title: "Invitation already accepted",
    body: "This account is ready. Sign in with your email address and password.",
  },
  unconfigured: {
    title: "Authentication is not configured",
    body: "Set the Supabase server variables before accepting invitations.",
  },
  unavailable: {
    title: "Invitation service unavailable",
    body: "We could not check this invitation. Try again in a moment.",
  },
}

export function InviteNotice({ state }: { state: InviteNoticeState }) {
  const copy = COPY[state]

  return (
    <CentredCard>
      <h1 className="mt-8 text-2xl font-semibold tracking-[-0.03em]">{copy.title}</h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">{copy.body}</p>
      {state === "accepted" || state === "missing" || state === "invalid" ? (
        <Button
          nativeButton={false}
          render={<Link href="/login" />}
          className="mt-6 w-full"
          size="lg"
        >
          <LogIn aria-hidden="true" className="size-4" />
          Go to sign in
        </Button>
      ) : null}
    </CentredCard>
  )
}
