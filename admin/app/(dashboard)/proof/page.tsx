import type { Metadata } from "next"

import { ProofScreen } from "@/features/proof/proof-screen"
import { loadCollection } from "@/lib/api/content"

export const metadata: Metadata = { title: "Proof" }
export const instant = false

export default async function Page() {
  const proof = await loadCollection("proof-items")

  return <ProofScreen proof={proof} />
}
