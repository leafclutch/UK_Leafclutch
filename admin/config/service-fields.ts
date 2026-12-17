import type { FieldGroup, FieldOption } from "@/lib/types/fields"

/**
 * Field registry for `ServiceCategoryData` and `ServiceData`.
 *
 * Names mirror the wire payload; the category select is built from the
 * categories on screen because its options are records, not constants.
 */

export const CATEGORY_FIELDS: readonly FieldGroup[] = [
  {
    title: "Category",
    description: "The heading that groups related services on the site.",
    fields: [
      {
        name: "name",
        label: "Name",
        control: "text",
        required: true,
        help: "Required. Shown above the services in this category.",
      },
      {
        name: "description",
        label: "Description",
        control: "textarea",
        rows: 3,
        help: "Optional. One or two sentences under the heading.",
      },
    ],
  },
  {
    title: "Publishing",
    fields: [
      {
        name: "publishing_note",
        label: "Before you unpublish",
        control: "note",
        text: "A category cannot be unpublished or deleted while a published service or project uses it. Move those records first, or the change is refused.",
      },
    ],
  },
]

export function serviceFieldGroups(categories: readonly FieldOption[]): FieldGroup[] {
  return [
    {
      title: "Service",
      fields: [
        {
          name: "category_id",
          label: "Category",
          control: "select",
          required: true,
          options: categories,
          help: "A service can only be published while its category is published.",
        },
        {
          name: "title",
          label: "Name",
          control: "text",
          required: true,
        },
        {
          name: "short_description",
          label: "Short description",
          control: "textarea",
          rows: 2,
          required: true,
          help: "One sentence, used in lists and cards.",
        },
        {
          name: "long_description",
          label: "Long description",
          control: "textarea",
          rows: 6,
          help: "Optional. The body of the service page.",
        },
      ],
    },
    {
      title: "Icon",
      fields: [
        {
          name: "icon_media_id",
          label: "Icon",
          control: "media",
          maxItems: 1,
          help: "Optional. A public image from the media library.",
        },
      ],
    },
  ]
}
