"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BrandMark } from "@/components/shared/brand-mark"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useSession } from "@/components/providers/session-provider"
import { isActivePath, navForRole } from "@/config/navigation"
import { cn } from "@/lib/utils"

export function AppSidebar() {
  const pathname = usePathname()
  const user = useSession()
  const groups = navForRole(user.role)
  const reduceMotion = useReducedMotion()
  const activeHref =
    groups.flatMap((group) => group.items).find((item) => isActivePath(pathname, item.href))
      ?.href ?? null

  return (
    <Sidebar>
      <SidebarHeader className="px-2.5 py-3 group-data-[collapsible=icon]:px-1.5">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-2xl px-1.5 py-1.5 outline-hidden group-data-[collapsible=icon]:px-0 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-sidebar-accent text-brand-green ring-1 ring-sidebar-border group-data-[collapsible=icon]:size-9">
            <BrandMark className="size-9 group-data-[collapsible=icon]:size-8" />
          </span>
          <span className="flex min-w-0 flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-base font-semibold tracking-[-0.01em]">Leafclutch</span>
            <span className="truncate text-sm text-sidebar-foreground/65">Admin panel</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-2.5 pb-4 group-data-[collapsible=icon]:px-1.5">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="py-2">
            <SidebarGroupLabel className="h-7 px-2.5 text-sm font-medium text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5 group-data-[collapsible=icon]:items-center">
                {group.items.map((item) => {
                  const active = activeHref === item.href

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={active}
                        tooltip={item.title}
                        className={cn(
                          "relative h-10 gap-2.5 rounded-full px-3 text-[15px] transition-colors duration-200 ease-out group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!",
                          active
                            ? "font-medium text-primary-foreground hover:bg-transparent hover:text-primary-foreground active:bg-transparent active:text-primary-foreground data-active:bg-transparent data-active:text-primary-foreground"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                        )}
                      >
                        {active ? (
                          <motion.span
                            aria-hidden="true"
                            initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{
                              duration: reduceMotion ? 0 : 0.16,
                              ease: "easeOut",
                            }}
                            className="primary-depth absolute inset-0 rounded-full shadow-button"
                          />
                        ) : null}
                        <item.icon
                          strokeWidth={active ? 1.5 : 2}
                          className="relative z-10 size-4.5 transition-colors duration-200 ease-out"
                        />
                        <span className="relative z-10 group-data-[collapsible=icon]:hidden">
                          {item.title}
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-3 py-3 group-data-[collapsible=icon]:hidden">
        <div className="flex items-center justify-between gap-2.5 text-sm text-sidebar-foreground/60">
          <span className="truncate">Foundation build</span>
          <span className="tabular-nums">v0.1.0</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
