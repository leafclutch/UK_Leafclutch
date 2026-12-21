import type { FieldGroup } from "@/lib/types/fields"

/**
 * Field registry for `LegalPageData`.
 *
 * The four legal pages are seeded identities, so there is no create, delete or
 * order. The body is Markdown and must be rendered through a sanitizer.
 */
export const LEGAL_PAGE_GROUPS: readonly FieldGroup[] = [
  {
    title: "Page",
    description: "One of the four fixed legal pages. Its address is fixed and cannot be changed.",
    fields: [
      {
        name: "title",
        label: "Page title",
        control: "text",
        required: true,
        maxLength: 70,
      },
      {
        name: "effective_on",
        label: "Effective date",
        control: "date",
        required: true,
        help: "The date the current text takes effect.",
      },
    ],
  },
  {
    title: "Body",
    fields: [
      {
        name: "body",
        label: "Body",
        control: "textarea",
        rows: 16,
        required: true,
        help: "Basic Markdown. The public site displays the formatted text.",
      },
    ],
  },
  {
    title: "Approval",
    fields: [
      {
        name: "approval_note",
        label: "Two-person approval",
        control: "note",
        text: "A different Admin must approve the current draft before it can be published. Approval creates a new version, so it must be approved again after further edits.",
      },
    ],
  },
]
