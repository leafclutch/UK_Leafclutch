import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { getLandingPage, getSettings } from "@/lib/content/index";
import footerLogo from "@/assets/footer-logo.png";

async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

const Footer = async () => {
   const currentYear = await getCurrentYear();

  let landingPage;
  let settings;

  try {
    [landingPage, settings] = await Promise.all([
      getLandingPage(),
      getSettings(),
    ]);
  } catch (error) {
    console.error("Failed to load footer content:", error);
    return null;
  }

  if (!settings) return null;

  const services = landingPage.sections.find(
    (section) => section.key === "services",
  );

  const serviceItems =
    services?.data.groups.flatMap((group) => group.items) ?? [];

  const { company, footer_links, legal_pages } = settings.data;

  return (
    <footer className="relative isolate overflow-hidden bg-primary text-white">
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 mx-auto h-36 w-4/5 max-w-4xl rounded-full bg-linear-to-r from-transparent via-accent/20 to-transparent blur-3xl"
        />
        <p
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-6 z-0 overflow-hidden text-center font-jakarta text-[clamp(3rem,15vw,13rem)] font-extrabold leading-none tracking-tight text-white/2"
        >
          LEAFCLUTCH
        </p>

        <div className="section-inner relative z-10 grid grid-cols-1 gap-10 px-5 pb-40 pt-14 sm:grid-cols-2 sm:px-8 sm:pb-44 lg:grid-cols-5 lg:px-10 lg:pt-20">
          <div className="sm:col-span-2 lg:col-span-3">
            <Link
              href="/"
              aria-label="LeafClutch Technologies home"
              className="inline-flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <Image
                src={footerLogo}
                alt="LeafClutch Technologies"
                width={448}
                height={168}
                sizes="(max-width: 640px) 220px, 250px"
                className="h-auto w-56 sm:w-60"
              />
            </Link>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/75 sm:text-base">
              LeafClutch Technologies is a Nepal-based software company
              supporting businesses in the UK with software, websites and
              digital services.
            </p>
            <p className="mt-4 text-sm leading-6 text-white/60">
              {company.geographic_address}, {company.country_of_incorporation}
            </p>
            {company.registration_number && (
              <p className="mt-1 text-sm leading-6 text-white/60">
                {company.home_registry
                  ? `${company.home_registry} registration number`
                  : "Registration number"}
                : {company.registration_number}
              </p>
            )}
            {company.vat_number && (
              <p className="mt-1 text-sm leading-6 text-white/60">
                VAT number: {company.vat_number}
              </p>
            )}
          </div>

          <nav aria-label="Footer navigation">
            <h2 className="font-jakarta text-base font-semibold">Explore</h2>
            <ul className="mt-4 space-y-1">
              {footer_links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center py-2 text-sm text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer services">
            <h2 className="font-jakarta text-base font-semibold">Services</h2>
            <ul className="mt-4 space-y-1">
              {serviceItems.map((service) => (
                <li key={service.id}>
                  <Link
                    href="/#services"
                    className="inline-flex min-h-11 items-center py-2 text-sm text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
                  >
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="relative z-10 border-t border-white/20">
        <div className="section-inner flex flex-col gap-3 px-5 py-5 text-sm text-white/65 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p>
            &copy; {currentYear} {company.legal_name}. All rights reserved.
          </p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-5">
              {legal_pages.map((page) => (
                <li key={page.key}>
                  <Link
                    href={page.path}
                    className="inline-flex min-h-11 items-center py-2 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
