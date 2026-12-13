import type { ServicesData } from "@/types/content";
import SectionHeading from "../ui/SectionHeading";

import ServiceList from "../ui/ServiceList";

const Services = ({ data }: { data: ServicesData }) => {
  const { heading, intro, groups } = data;

  if (!groups?.length) return null;

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="py-12 overflow-x-hidden sm:py-16 lg:py-24 scroll-mt-20 bg-background"
    >
      <div className="section-inner pr-4 sm:pr-6 lg:pr-8">
        <SectionHeading badge="Our Services" align="right" title={heading} subtitle={intro} />
      </div>
      <ServiceList groups={groups} />
    </section>
  );
};

export default Services;
