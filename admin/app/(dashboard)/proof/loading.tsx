import { LoadingCollection } from "@/components/shared/page-skeleton"

export default function ProofLoading() {
  return (
    <LoadingCollection
      title="Proof"
      description="Figures, testimonials and client logos shown on the site."
      views={["Figures", "Testimonials", "Logos"]}
    />
  )
}
