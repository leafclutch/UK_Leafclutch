import type { SettingsTab } from "@/lib/types/fields"

/**
 * Field registry for `SiteSettingsData`.
 *
 * The singleton is seeded with the key `site`; there is no create or delete.
 * Values are grouped into the tabs an editor looks for, but the wire payload
 * is one object.
 */
export const SETTINGS_TABS: readonly SettingsTab[] = [
  {
    id: "company",
    title: "Company",
    description: "The legal identity shown on the legal pages, the footer and contact.",
    groups: [
      {
        title: "Legal identity",
        fields: [
          {
            name: "legal_name",
            label: "Legal name",
            control: "text",
            requiredAtPublish: true,
            help: "The company's exact registered name.",
          },
          {
            name: "country_of_incorporation",
            label: "Country of incorporation",
            control: "text",
            requiredAtPublish: true,
          },
          {
            name: "geographic_address",
            label: "Geographic address",
            control: "textarea",
            rows: 3,
            requiredAtPublish: true,
            help: "One address, as it should appear in print.",
          },
        ],
      },
    ],
  },
  {
    id: "contact",
    title: "Contact",
    description: "Where enquiries and client messages are sent.",
    groups: [
      {
        title: "Details",
        fields: [
          {
            name: "contact_email",
            label: "Contact email",
            control: "email",
            requiredAtPublish: true,
          },
          {
            name: "phone",
            label: "Phone",
            control: "text",
            help: "Optional. Include the country code.",
          },
        ],
      },
    ],
  },
  {
    id: "registration",
    title: "Registration",
    description: "Registry and company details shown with the legal identity.",
    groups: [
      {
        title: "Registry",
        fields: [
          { name: "home_registry", label: "Home registry", control: "text" },
          { name: "registration_number", label: "Registration number", control: "text" },
          { name: "head_office_location", label: "Head office location", control: "text" },
          { name: "legal_form", label: "Legal form", control: "text" },
          {
            name: "limited_liability_status",
            label: "Limited liability status",
            control: "text",
          },
          {
            name: "insolvency_information",
            label: "Insolvency information",
            control: "text",
            help: "Leave empty when there is nothing to disclose.",
          },
          { name: "vat_number", label: "VAT number", control: "text" },
        ],
      },
    ],
  },
  {
    id: "hours",
    title: "Opening hours",
    description: "Shown on the contact page in Europe/London time.",
    groups: [
      {
        title: "Working hours",
        fields: [
          {
            name: "working_hours",
            label: "Hours",
            control: "working-hours",
            requiredAtPublish: true,
            help: "One row per day. A closed day hides its times.",
          },
        ],
      },
    ],
  },
  {
    id: "footer",
    title: "Footer",
    description: "Links shown in the site footer, in order.",
    groups: [
      {
        title: "Footer links",
        fields: [
          {
            name: "footer_links",
            label: "Links",
            control: "record-list",
            itemLabel: "Footer link",
            reorderable: true,
            help: "The four legal pages are linked from their own records. Add any other footer link here.",
            fields: [
              { name: "label", label: "Label", control: "text", required: true, maxLength: 40 },
              {
                name: "href",
                label: "Target",
                control: "text",
                required: true,
                placeholder: "/contact",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "seo",
    title: "SEO defaults",
    description: "Used when a page has no title, description or social image of its own.",
    groups: [
      {
        title: "Defaults",
        fields: [
          {
            name: "seo_defaults.meta_title",
            label: "Meta title",
            control: "text",
            maxLength: 60,
          },
          {
            name: "seo_defaults.meta_description",
            label: "Meta description",
            control: "textarea",
            rows: 3,
            maxLength: 160,
          },
          {
            name: "seo_defaults.default_social_image_media_id",
            label: "Default social image",
            control: "media",
            maxItems: 1,
            help: "A live public image, at least 1200 × 630.",
          },
        ],
      },
    ],
  },
]
