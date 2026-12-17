import { ShieldUser, User } from "lucide-react"

import type { FieldGroup } from "@/lib/types/fields"

export const USER_FIELDS: readonly FieldGroup[] = [
  {
    title: "Permissions",
    fields: [
      {
        name: "role",
        label: "Role",
        control: "choice",
        required: true,
        options: [
          {
            value: "Admin",
            label: "Admin",
            icon: ShieldUser,
            details: [
              "Publish and approve work",
              "Manage staff, roles and invitations",
              "Read the audit log",
            ],
          },
          {
            value: "Editor",
            label: "Editor",
            icon: User,
            details: [
              "Edit drafts and upload media",
              "Send work for review",
              "Cannot publish or approve",
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Access",
    fields: [
      {
        name: "disabled",
        label: "Account access",
        control: "switch",
        invert: true,
        onLabel: "Active",
        offLabel: "Disabled",
        help: "A disabled account cannot sign in and every session is revoked. The last remaining admin cannot be disabled.",
      },
    ],
  },
]

export const INVITE_FIELDS: readonly FieldGroup[] = [
  {
    title: "Invite",
    description: "The invitation expires after seven days.",
    fields: [
      { name: "name", label: "Name", control: "text", required: true, maxLength: 80 },
      { name: "email", label: "Email", control: "email", required: true },
      {
        name: "role",
        label: "Role",
        control: "select",
        required: true,
        defaultValue: "Editor",
        options: [
          { value: "Admin", label: "Admin" },
          { value: "Editor", label: "Editor" },
        ],
      },
    ],
  },
]
