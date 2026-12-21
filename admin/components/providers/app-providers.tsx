"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"
import { SaveQueueProvider } from "@/components/providers/save-queue-provider"
import { ThemeBoot } from "@/components/shared/theme-boot"
import { isApiError } from "@/lib/api/errors"

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (isApiError(error)) {
            const retryable = error.status === 0 || error.status >= 500
            return retryable && failureCount < 1
          }

          return failureCount < 1
        },
      },
      mutations: {
        retry: false,
      },
    },
  })
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeBoot />
      <SaveQueueProvider>{children}</SaveQueueProvider>
    </QueryClientProvider>
  )
}
