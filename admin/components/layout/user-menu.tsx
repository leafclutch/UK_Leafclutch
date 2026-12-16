"use client"

import { ChevronDown, Keyboard, LoaderCircle, LogOut } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { useSession } from "@/components/providers/session-provider"
import { PersonAvatar } from "@/components/shared/person-avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useActionToast } from "@/hooks/use-action-toast"
import { roleLabel } from "@/lib/auth/session"
import { hardNavigate } from "@/lib/navigate"

export function UserMenu({ onShowShortcuts }: { onShowShortcuts?: () => void }) {
  const queryClient = useQueryClient()
  const user = useSession()
  const [pending, setPending] = useState(false)
  const { track } = useActionToast()

  const signOut = useCallback(async () => {
    if (pending) return
    setPending(true)

    try {
      await track(
        (async () => {
          const response = await fetch("/api/auth/sign-out", { method: "POST" })
          if (!response.ok) throw new Error("Sign out failed")
          return response
        })(),
        { pending: "Signing out…", success: "Signed out" },
      )
    } catch (error) {
      // Don't redirect on failure — let the user stay signed in and retry.
      console.error("Sign out failed:", error)
      setPending(false)
      return
    }

    // Drop the Query cache, then hard-navigate so the Next router cache is also
    // discarded: a client-side replace would leave this session's screens for
    // the next user on this tab.
    queryClient.clear()
    hardNavigate("/login")
  }, [pending, track, queryClient])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex items-center gap-2.5 rounded-full border p-1 pr-4 outline-hidden transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/40"
            aria-label={`Account menu for ${user.name}`}
            aria-haspopup="menu"
          >
            <PersonAvatar name={user.name} />
            <span className="hidden text-left leading-tight sm:flex sm:flex-col">
              <span className="text-sm font-medium">{user.name}</span>
              <span className="text-sm text-muted-foreground">{roleLabel(user.role)}</span>
            </span>
            <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
          </button>
        }
      />
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 px-3 py-2">
            <span className="text-[15px] font-medium text-foreground">{user.name}</span>
            <span className="text-sm font-normal break-all text-muted-foreground">
              {user.email}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={onShowShortcuts}>
            <Keyboard aria-hidden="true" className="size-4" />
            Keyboard shortcuts
            <DropdownMenuShortcut>?</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={signOut}
            disabled={pending}
            aria-busy={pending}
            className="text-destructive focus:text-destructive"
          >
            {pending ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <LogOut aria-hidden="true" className="size-4" />
            )}
            {pending ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
