import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SaveQueueProvider } from "@/components/providers/save-queue-provider"
import { render } from "@testing-library/react"
import type { ReactElement } from "react"

/** Render under a fresh QueryClient that never retries, for screens that query. */
export function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <SaveQueueProvider>{ui}</SaveQueueProvider>
    </QueryClientProvider>,
  )
}
