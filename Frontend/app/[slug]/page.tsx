import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LegalDocument from "@/components/ui/LegalDocument";
import { getPublishedLegalPage } from "@/lib/content";

type Props = {
  params: Promise<{ slug: string }>;
};

async function findLegalPage(slug: string) {
  return getPublishedLegalPage(`/${slug}`);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const legalPage = await findLegalPage(slug);

  if (!legalPage) notFound();

  return {
    title: legalPage.seo?.meta_title ?? legalPage.title,
    description: legalPage.seo?.meta_description ?? undefined,
  };
}

export async function LegalPageContent({ params }: Props) {
  const { slug } = await params;
  const legalPage = await findLegalPage(slug);

  if (!legalPage) notFound();

  return (
    <LegalDocument
      title={legalPage.title}
      body={legalPage.body}
      effectiveOn={legalPage.effective_on}
    />
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <LegalPageContent params={params} />
    </Suspense>
  );
}
