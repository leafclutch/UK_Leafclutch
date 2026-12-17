import type { SectionKey } from "@/lib/types/content"
import type { SectionDefinition, TextField } from "@/lib/types/fields"

/**
 * The ten fixed landing-page sections, in render order.
 *
 * Field names mirror the `SectionPayload` union in `Backend/docs/openapi.yaml`.
 * Sections that render records from another screen (proof, services, projects,
 * testimonials, FAQs) only carry copy here; the records are edited where they
 * live, so there is no second copy to drift.
 */

const headlineField: TextField = {
  name: "headline",
  label: "Headline",
  control: "text",
  required: true,
  help: "The one line that carries the first screen. Required to publish.",
}

const introductionField: TextField = {
  name: "introduction",
  label: "Introduction",
  control: "textarea",
  rows: 3,
  help: "Optional supporting copy. Leave blank to show only the heading.",
}

const sectionHeadingField: TextField = {
  name: "heading",
  label: "Heading",
  control: "text",
  help: "Optional. Leave blank to use the site default.",
}

const bodyField: TextField = {
  name: "body",
  label: "Body",
  control: "textarea",
  rows: 4,
  required: true,
  help: "Required to publish. Plain text only.",
}

export const SECTION_DEFINITIONS: { [K in SectionKey]: SectionDefinition<K> } = {
  hero: {
    key: "hero",
    type: "hero",
    title: "Hero",
    description: "The first screen: a headline, a short introduction and up to two buttons.",
    groups: [
      {
        title: "Copy",
        fields: [headlineField, introductionField],
      },
      {
        title: "Buttons",
        description: "Both buttons are optional. Each needs a label and a target.",
        fields: [
          {
            name: "primary_action",
            label: "Primary button",
            control: "action-link",
            optional: true,
            labelMaxLength: 30,
            hrefPlaceholder: "#contact",
          },
          {
            name: "secondary_action",
            label: "Secondary button",
            control: "action-link",
            optional: true,
            labelMaxLength: 30,
            hrefPlaceholder: "#work",
          },
        ],
      },
      {
        title: "Image",
        fields: [
          {
            name: "media_id",
            label: "Hero image",
            control: "media",
            maxItems: 1,
            help: "Optional. Images are uploaded and described on the Media screen.",
          },
        ],
      },
    ],
  },
  proof: {
    key: "proof",
    type: "proof_figures",
    title: "Proof figures",
    description: "A heading for the figures. The figures themselves are approved records.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField],
      },
      {
        title: "Figures",
        fields: [
          {
            name: "proof_source",
            label: "Where these come from",
            control: "note",
            text: "Figures are created and approved on the Proof screen. Only figures with an active, unexpired approval appear on the site.",
            link: { href: "/proof", label: "Manage figures in Proof" },
          },
        ],
      },
    ],
  },
  services: {
    key: "services",
    type: "services",
    title: "Services",
    description: "The heading and introduction above the service groups.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, introductionField],
      },
      {
        title: "Services",
        fields: [
          {
            name: "services_source",
            label: "Where these come from",
            control: "note",
            text: "Service groups and services come from the Services screen. Only published categories and services appear.",
            link: { href: "/services", label: "Manage services" },
          },
        ],
      },
    ],
  },
  "not-sure": {
    key: "not-sure",
    type: "not_sure",
    title: "Not sure what you need?",
    description: "A short prompt that points people at the contact form.",
    groups: [
      {
        title: "Copy",
        fields: [
          { ...sectionHeadingField, required: true, help: "Required to publish." },
          bodyField,
        ],
      },
      {
        title: "Button",
        fields: [
          {
            name: "action",
            label: "Button",
            control: "action-link",
            optional: true,
            labelMaxLength: 30,
            hrefPlaceholder: "#contact",
          },
        ],
      },
    ],
  },
  work: {
    key: "work",
    type: "featured_work",
    title: "Featured work",
    description: "The heading and introduction above the featured projects.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, introductionField],
      },
      {
        title: "Projects",
        fields: [
          {
            name: "work_source",
            label: "Where these come from",
            control: "note",
            text: "Featured projects come from the Projects screen. Only published projects with an active approval appear.",
            link: { href: "/projects", label: "Manage projects" },
          },
        ],
      },
    ],
  },
  process: {
    key: "process",
    type: "how_we_work",
    title: "How we work",
    description: "The stages and the three assurances shown beside them.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, introductionField],
      },
      {
        title: "Stages",
        description: "Up to four stages. Position is the stage number.",
        fields: [
          {
            name: "stages",
            label: "Stages",
            control: "record-list",
            maxItems: 4,
            itemLabel: "Stage",
            reorderable: true,
            fields: [
              {
                name: "title",
                label: "Stage name",
                control: "text",
                required: true,
              },
              {
                name: "body",
                label: "Description",
                control: "textarea",
                rows: 2,
                required: true,
              },
            ],
          },
        ],
      },
      {
        title: "Assurances",
        description: "Three short notes shown with the stages.",
        fields: [
          {
            name: "code_ownership_note",
            label: "Code ownership",
            control: "textarea",
            rows: 2,
            help: "Optional. Leave blank to hide this note.",
          },
          {
            name: "security_note",
            label: "Security",
            control: "textarea",
            rows: 2,
            help: "Optional. Leave blank to hide this note.",
          },
          {
            name: "uk_hours_note",
            label: "UK hours",
            control: "textarea",
            rows: 2,
            help: "Optional. Leave blank to hide this note.",
          },
        ],
      },
    ],
  },
  about: {
    key: "about",
    type: "about",
    title: "About",
    description: "A heading, the body copy and an optional image.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, bodyField],
      },
      {
        title: "Image",
        fields: [
          {
            name: "media_id",
            label: "About image",
            control: "media",
            maxItems: 1,
            help: "Optional. Images are uploaded and described on the Media screen.",
          },
        ],
      },
    ],
  },
  testimonials: {
    key: "testimonials",
    type: "testimonials",
    title: "Testimonials",
    description: "The heading and introduction above the approved quotes.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, introductionField],
      },
      {
        title: "Quotes",
        fields: [
          {
            name: "testimonials_source",
            label: "Where these come from",
            control: "note",
            text: "Quotes come from the Proof screen. Only testimonials with an active, unexpired approval appear.",
            link: { href: "/proof", label: "Manage testimonials in Proof" },
          },
        ],
      },
    ],
  },
  faqs: {
    key: "faqs",
    type: "faqs",
    title: "FAQs",
    description: "The heading and introduction above the published questions.",
    groups: [
      {
        title: "Copy",
        fields: [sectionHeadingField, introductionField],
      },
      {
        title: "Questions",
        fields: [
          {
            name: "faqs_source",
            label: "Where these come from",
            control: "note",
            text: "Questions and answers come from the FAQs screen. Only published questions appear.",
            link: { href: "/faqs", label: "Manage FAQs" },
          },
        ],
      },
    ],
  },
  contact: {
    key: "contact",
    type: "contact",
    title: "Contact",
    description: "The form copy, the response promise and the optional booking link.",
    groups: [
      {
        title: "Copy",
        fields: [
          sectionHeadingField,
          introductionField,
          {
            name: "response_time_text",
            label: "Response time",
            control: "textarea",
            rows: 2,
            help: "Optional. Shown beside the form, for example “We reply within one working day”.",
          },
        ],
      },
      {
        title: "What happens next",
        fields: [
          {
            name: "what_happens_next",
            label: "What happens next",
            control: "textarea",
            rows: 3,
            help: "Optional. Plain text shown after the form is sent.",
          },
        ],
      },
      {
        title: "Booking",
        fields: [
          {
            name: "calendar_link",
            label: "Calendar link",
            control: "action-link",
            optional: true,
            labelMaxLength: 30,
            hrefPlaceholder: "https://cal.com/…",
            help: "Optional. Adds a booking button beside the form.",
          },
        ],
      },
    ],
  },
}
