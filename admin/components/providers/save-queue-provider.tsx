"use client"

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { toast } from "sonner"
import { SaveQueue, type SaveEvent, type SaveStatus } from "@/lib/save-queue"

const SaveQueueContext = createContext<SaveQueue | null>(null)

function sentenceCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function SaveQueueProvider({ children }: { children: ReactNode }) {
  const [queue] = useState(() => new SaveQueue())
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot)
  const seen = useRef(new Map<string, SaveStatus>())
  const queueRef = useRef(queue)

  useEffect(() => {
    if (!snapshot.unsettled) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [snapshot.unsettled])

  useEffect(() => {
    const currentKeys = new Set(snapshot.entries.map((entry) => entry.key))

    for (const key of seen.current.keys()) {
      if (!currentKeys.has(key)) seen.current.delete(key)
    }

    for (const entry of snapshot.entries) {
      const previous = seen.current.get(entry.key)
      if (previous === entry.status) continue
      seen.current.set(entry.key, entry.status)

      const id = `save:${entry.key}`

      if (entry.status === "saving") {
        toast.loading(`Saving ${entry.subject}…`, { id })
      } else if (entry.status === "succeeded") {
        toast.success(`${sentenceCase(entry.subject)} saved`, { id })
      } else {
        toast.error(`Couldn’t save ${entry.subject}`, {
          id,
          description: entry.conflict
            ? `${entry.error ?? "Someone else saved a newer version."} Reload before retrying.`
            : entry.error,
          duration: Infinity,
          closeButton: true,
          action: {
            label: "Retry",
            onClick: () => queueRef.current.retry(entry.key),
          },
        })
      }
    }
  }, [snapshot.entries])

  return <SaveQueueContext.Provider value={queue}>{children}</SaveQueueContext.Provider>
}

export function useSaveQueue(): SaveQueue {
  const queue = useContext(SaveQueueContext)
  if (!queue) throw new Error("useSaveQueue must be used inside SaveQueueProvider")
  return queue
}

/** Subscribe once to all queue settlements for this screen. */
export function useSaveEvents(handler: (event: SaveEvent) => void): void {
  const queue = useSaveQueue()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => queue.subscribeEvents((event) => handlerRef.current(event)), [queue])
}
