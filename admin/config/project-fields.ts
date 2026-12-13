import type { FieldGroup, FieldOption } from "@/lib/types/fields"
import { approvalNoteGroup } from "@/config/shared-fields"

export function projectFieldGroups(categories: readonly FieldOption[]): FieldGroup[] {
  return [
    {
      title: "Project",
      description: "The case study as it appears in the featured work section.",
      fields: [
        { name: "title", label: "Title", control: "text", required: true, maxLength: 80 },
        {
          name: "client_need",
          label: "Client need",
          control: "textarea",
          rows: 3,
          required: true,
          help: "What the client came to you with.",
        },
        {
          name: "work_done",
          label: "Work done",
          control: "textarea",
          rows: 4,
          required: true,
        },
        {
          name: "result",
          label: "Result",
          control: "textarea",
          rows: 3,
          help: "Optional. The outcome, with a number where one exists.",
        },
        {
          name: "technologies",
          label: "Technologies",
          control: "string-list",
          minItems: 1,
          maxItems: 12,
          itemMaxLength: 40,
          itemLabel: "Technology",
          addLabel: "Add technology",
          required: true,
        },
        {
          name: "service_category_id",
          label: "Service category",
          control: "select",
          options: categories,
          help: "Optional. A project can only publish while its category is published.",
        },
      ],
    },
    {
      title: "Media",
      description: "Every image must be live public media. The first cover is used in listings.",
      // shortcut: the row order becomes each item's sort_order when the transport lands.
      fields: [
        {
          name: "media",
          label: "Images",
          control: "record-list",
          itemLabel: "Image",
          reorderable: true,
          fields: [
            {
              name: "media_id",
              label: "Image",
              control: "media",
              maxItems: 1,
              required: true,
            },
            {
              name: "role",
              label: "Role",
              control: "select",
              required: true,
              options: [
                { value: "cover", label: "Cover" },
                { value: "screenshot", label: "Screenshot" },
              ],
            },
          ],
        },
      ],
    },
    approvalNoteGroup,
  ]
}
