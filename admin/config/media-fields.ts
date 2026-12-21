import type { FieldGroup } from "@/lib/types/fields"

export const MEDIA_FIELDS: readonly FieldGroup[] = [
  {
    title: "File",
    description: "Public images need alt text. Private evidence never appears on the site.",
    fields: [
      {
        name: "original_filename",
        label: "Filename",
        control: "text",
        required: true,
        maxLength: 120,
      },
      {
        name: "visibility",
        label: "Visibility",
        control: "toggle",
        off: { value: "private", label: "Private" },
        on: { value: "public", label: "Public" },
        help: "Private evidence can only become public when it is an image with alt text.",
      },
      {
        name: "alt_text",
        label: "Alt text",
        control: "textarea",
        rows: 3,
        maxLength: 200,
        help: "Required while public. Describe what the image shows, not the file name.",
      },
    ],
  },
  {
    title: "Dimensions",
    description: "Optional technical metadata. Clearing a value removes it.",
    fields: [
      { name: "width", label: "Width", control: "number", min: 1, max: 20000 },
      { name: "height", label: "Height", control: "number", min: 1, max: 20000 },
    ],
  },
  {
    title: "Storage",
    fields: [
      {
        name: "storage_note",
        label: "Deleting a file",
        control: "note",
        text: "Deleting is refused while a section, service, project, proof item or approval references the file. Remove references before deleting unused media.",
      },
    ],
  },
]
