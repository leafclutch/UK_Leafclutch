import type { Metadata } from "next"
import { SessionProvider } from "@/components/providers/session-provider"
import { PickerRecordsProvider } from "@/components/providers/picker-records-provider"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { PageTransition } from "@/components/shared/page-transition"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { requireSessionUser } from "@/lib/auth/server"

export const metadata: Metadata = {
  title: {
    default: "Dashboard | Leafclutch Admin",
    template: "%s | Leafclutch Admin",
  },
}

export const instant = false

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The session read is a `use cache: private` entry, so it rides the
  // per-session App Shell and is served from the browser on revisits. The
  // cross-screen picker records load client-side (PickerRecordsProvider), so
  // they never block the shell.
  const user = await requireSessionUser()

  return (
    <SessionProvider user={user}>
      <PickerRecordsProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset>
            <AppTopbar />
            <div className="flex min-h-0 flex-1 px-5 py-8 lg:px-10 lg:py-10">
              <PageTransition className="flex min-h-0 min-w-0 flex-1 flex-col">
                {children}
              </PageTransition>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </PickerRecordsProvider>
    </SessionProvider>
  )
}
