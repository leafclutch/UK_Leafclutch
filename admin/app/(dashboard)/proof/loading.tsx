import { LoadingCollection } from "@/components/shared/page-skeleton"

export default function ProofLoading() {
  return (
    <LoadingCollection
      title="Proof"
      description="Proof figures, testimonials and client logos shown on the site."
      views={["Proof figures", "Testimonials", "Client logos"]}
    />
  )
}
