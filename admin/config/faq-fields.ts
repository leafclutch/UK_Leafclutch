import type { FieldGroup } from "@/lib/types/fields"

export const FAQ_FIELDS: readonly FieldGroup[] = [
  {
    title: "FAQ",
    description: "One question and the answer shown under it on the landing page.",
    fields: [
      {
        name: "question",
        label: "Question",
        control: "text",
        required: true,
        help: "Phrase it the way a visitor would ask it.",
      },
      {
        name: "answer",
        label: "Answer",
        control: "textarea",
        rows: 5,
        required: true,
      },
    ],
  },
  {
    title: "Publishing",
    fields: [
      {
        name: "order_note",
        label: "Order",
        control: "note",
        text: "The landing page lists FAQs in this order. Use Move up and Move down in a question's menu to change it.",
      },
    ],
  },
]
