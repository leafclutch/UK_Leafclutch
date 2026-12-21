import type { Metadata } from "next"
import { SignInScreen } from "@/features/auth/sign-in-screen"
import { getSupabaseConfig, previewEnabled } from "@/lib/auth/env"

export const metadata: Metadata = { title: "Sign in" }

export const instant = false

type LoginPageProps = {
  searchParams: Promise<{ reason?: string; next?: string }>
}

export default async function Page({ searchParams }: LoginPageProps) {
  const { reason, next } = await searchParams

  return (
    <SignInScreen
      reason={reason}
      next={next}
      configured={getSupabaseConfig() !== null}
      preview={previewEnabled()}
    />
  )
}
