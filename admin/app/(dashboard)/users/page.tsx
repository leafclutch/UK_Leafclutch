import type { Metadata } from "next"
import { connection } from "next/server"

import { UsersScreen } from "@/features/auth/users-screen"
import { listInvites, listUsers } from "@/lib/api/users"
import { requireRole } from "@/lib/auth/server"

export const metadata: Metadata = { title: "Users" }
export const instant = false

type UsersPageProps = {
  searchParams: Promise<{ invite?: string }>
}

export default async function Page({ searchParams }: UsersPageProps) {
  await connection()
  await requireRole("admin")

  const [{ invite }, users, invites] = await Promise.all([searchParams, listUsers(), listInvites()])

  return <UsersScreen users={users} invites={invites} initialInviteOpen={invite === "1"} />
}
