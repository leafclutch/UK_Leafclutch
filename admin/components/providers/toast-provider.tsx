"use client"

import type { ReactNode } from "react"
import { Toaster } from "@/components/ui/toaster"

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster position="top-center" theme="system" richColors />
    </>
  )
}
