import type { Metadata } from "next"
import { ResetPasswordScreen } from "@/features/auth/reset-password-screen"
import { getSupabaseConfig, previewEnabled } from "@/lib/auth/env"

export const metadata: Metadata = { title: "Reset password" }

export const instant = false

type ResetPageProps = {
  searchParams: Promise<{ error?: string; request?: string }>
}

export default async function Page({ searchParams }: ResetPageProps) {
  const { error, request } = await searchParams

  return (
    <ResetPasswordScreen
      error={error}
      requestMode={request === "1"}
      configured={getSupabaseConfig() !== null || previewEnabled()}
    />
  )
}
