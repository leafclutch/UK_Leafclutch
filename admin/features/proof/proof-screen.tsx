"use client"

import { PROOF_GROUPS } from "@/config/proof-fields"
import { CollectionScreen, type CollectionViewConfig } from "@/features/content/collection-screen"
import type { LoadedCollection } from "@/lib/api/content"
import { asFormValues, asString } from "@/lib/forms"
import type { ContentRecord } from "@/lib/content-state"
import type { FormValues } from "@/lib/types/forms"

type ProofKind = "figure" | "testimonial" | "logo"

function payload(values: FormValues | undefined): FormValues {
  return asFormValues(values?.payload)
}

function subset(loaded: LoadedCollection, kind: ProofKind): LoadedCollection {
  const records = loaded.records.filter((record) => record.kind === kind)

  return {
    records,
    values: Object.fromEntries(records.map((record) => [record.id, loaded.values[record.id]])),
  }
}

function newRecord(kind: ProofKind): ContentRecord {
  return {
    id: crypto.randomUUID(),
    slug: "",
    kind,
    draft_state: "draft",
    draft_version_id: null,
    published_version_id: null,
    revision: 0,
    updatedBy: "You",
    updatedAt: "Just now",
  }
}

function buildViews(proof: LoadedCollection): CollectionViewConfig[] {
  const figures = subset(proof, "figure")
  const testimonials = subset(proof, "testimonial")
  const logos = subset(proof, "logo")

  return [
    {
      id: "figures",
      collection: "proof-items",
      path: "/proof",
      label: "Proof figures",
      singular: "proof figure",
      requiresApproval: true,
      records: figures.records,
      values: figures.values,
      title: (values) => asString(payload(values).label),
      searchText: (values) =>
        `${asString(payload(values).value)} ${asString(payload(values).label)} ${asString(payload(values).context)}`,
      description: (id, snapshot) => {
        const data = payload(snapshot.values.figures?.[id])
        return asString(data.context) || "A proof figure in the proof strip."
      },
      groups: () => PROOF_GROUPS.figure,
      meta: (id, snapshot) => asString(payload(snapshot.values.figures?.[id]).value),
      create: () => ({
        record: newRecord("figure"),
        kind: "figure",
        values: {
          collection: "proof-items",
          media_id: null,
          payload: {
            kind: "figure",
            value: "Not set",
            label: "Untitled proof figure",
            context: null,
          },
        },
      }),
    },
    {
      id: "testimonials",
      collection: "proof-items",
      path: "/proof",
      label: "Testimonials",
      singular: "testimonial",
      requiresApproval: true,
      records: testimonials.records,
      values: testimonials.values,
      title: (values) => asString(payload(values).attribution_name),
      searchText: (values) =>
        `${asString(payload(values).quote)} ${asString(payload(values).attribution_name)} ${asString(payload(values).attribution_organisation)}`,
      description: (id, snapshot) => {
        const data = payload(snapshot.values.testimonials?.[id])
        const role = asString(data.attribution_role)
        const organisation = asString(data.attribution_organisation)
        return [role, organisation].filter(Boolean).join(" · ") || "A client testimonial."
      },
      groups: () => PROOF_GROUPS.testimonial,
      meta: (id, snapshot) =>
        asString(payload(snapshot.values.testimonials?.[id]).attribution_organisation),
      create: () => ({
        record: newRecord("testimonial"),
        kind: "testimonial",
        values: {
          collection: "proof-items",
          media_id: null,
          payload: {
            kind: "testimonial",
            quote: "Not set",
            attribution_name: "Untitled testimonial",
            attribution_role: null,
            attribution_organisation: null,
          },
        },
      }),
    },
    {
      id: "logos",
      collection: "proof-items",
      path: "/proof",
      label: "Client logos",
      singular: "client logo",
      requiresApproval: true,
      records: logos.records,
      values: logos.values,
      title: (values) => asString(payload(values).organisation_name),
      description: () => "A client logo shown in the proof strip.",
      groups: () => PROOF_GROUPS.logo,
      meta: (id, snapshot) => {
        const media = snapshot.values.logos?.[id]?.media_id
        return asString(media) ? "Logo set" : "No logo image"
      },
      create: () => ({
        record: newRecord("logo"),
        kind: "logo",
        values: {
          collection: "proof-items",
          media_id: null,
          payload: { kind: "logo", organisation_name: "Untitled client logo", website_url: null },
        },
      }),
    },
  ]
}

export function ProofScreen({ proof }: { proof: LoadedCollection }) {
  return <CollectionScreen label="Proof views" views={buildViews(proof)} />
}
