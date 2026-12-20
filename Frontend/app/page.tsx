import { Fragment } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Hero from "@/components/sections/Hero";
import Proof from "@/components/sections/Proof";
import Services from "@/components/sections/Services";
import NotSure from "@/components/sections/NotSure";
import Work from "@/components/sections/Work";
import HowWeWork from "@/components/sections/HowWeWork";
import Faq from "@/components/sections/Faq";
import Testimonials from "@/components/sections/Testimonials";
import About from "@/components/sections/About";
import Contact from "@/components/sections/Contact";

import { getLandingPage, getSettings } from "@/lib/content/index";
import type { Section, SiteSettings } from "@/types/content";

export async function generateMetadata(): Promise<Metadata> {
  const [page, settings] = await Promise.all([getLandingPage(), getSettings()]);

  return {
    title:
      page.seo.meta_title ??
      settings?.data.seo_defaults.meta_title ??
      undefined,
    description:
      page.seo.meta_description ??
      settings?.data.seo_defaults.meta_description ??
      undefined,
  };
}

function renderSection(section: Section, settings: SiteSettings | null) {
  switch (section.key) {
    case "hero":
      return <Hero data={section.data} />;
    case "proof":
      return <Proof data={section.data} />;
    case "services":
      return <Services data={section.data} />;
    case "not-sure":
      return <NotSure data={section.data} />;
    case "work":
      return <Work data={section.data} />;
    case "process":
      return <HowWeWork data={section.data} />;
    case "about":
      return <About data={section.data} />;
    case "testimonials":
      return <Testimonials data={section.data} />;
    case "faqs":
      return <Faq data={section.data} />;
    case "contact":
      if (!settings) return null;
      return (
        <Contact
          data={section.data}
          contact={settings.data.contact}
          privacyNotice={settings.data.privacy_notice}
        />
      );
  }
}

export default async function Home() {
  const [page, settings] = await Promise.all([getLandingPage(), getSettings()]);
  if (!settings || !page.sections.length) notFound();
  return (
    <div className="min-h-screen">
      {page.sections.map((section) => (
        <Fragment key={section.key}>
          {renderSection(section, settings)}
        </Fragment>
      ))}
    </div>
  );
}
