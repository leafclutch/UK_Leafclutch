"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, type ReactNode } from "react"

import { loadPickerRecordsAction } from "@/lib/actions/pickers"
import { unwrapResult } from "@/lib/actions/result"
import { queryKeys } from "@/lib/api/query-keys"
import type { PickerRecords } from "@/lib/types/pickers"

const EMPTY: PickerRecords = {
  service: [],
  project: [],
  proof_figure: [],
  testimonial: [],
  media: [],
}

const PickerRecordsContext = createContext<PickerRecords>(EMPTY)

/**
 * Records the cross-screen pickers point at. Seeded from the dashboard layout
 * so first paint stays server-rendered, then cached for the session and
 * revalidated by `useInvalidatePickerRecords` after a content or media write.
 */
export function PickerRecordsProvider({
  records,
  children,
}: {
  /** Server-seeded records for the first paint; omit to fetch them client-side. */
  records?: PickerRecords
  children: ReactNode
}) {
  const { data } = useQuery({
    queryKey: queryKeys.pickers.all,
    queryFn: async () => unwrapResult(await loadPickerRecordsAction()),
    // `undefined` leaves the query to fetch on mount; a seed is used as-is.
    initialData: records,
    staleTime: 5 * 60_000,
  })

  return (
    <PickerRecordsContext.Provider value={data ?? records ?? EMPTY}>
      {children}
    </PickerRecordsContext.Provider>
  )
}

export function usePickerRecords(): PickerRecords {
  return useContext(PickerRecordsContext)
}

/** Mark the shared picker records stale; call after any create, edit or delete of a picker record. */
export function useInvalidatePickerRecords(): () => void {
  const queryClient = useQueryClient()

  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.pickers.all })
  }, [queryClient])
}
