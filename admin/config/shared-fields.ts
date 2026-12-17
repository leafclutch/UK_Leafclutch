import type { FieldGroup } from "@/lib/types/fields"

/**
 * The publishing note every collection that needs a recorded client approval
 * carries, so the copy and the approval link live in one place.
 */
export const approvalNoteGroup: FieldGroup = {
  title: "Publishing",
  fields: [
    {
      name: "approval_note",
      label: "Client approval",
      control: "note",
      text: "Publishing needs an active, unexpired approval recorded against this exact version. Manage approvals before publishing or after the client changes their decision.",
      link: { href: "/approvals", label: "Manage approvals" },
    },
  ],
}
