import { parsePhoneNumberFromString } from "libphonenumber-js";
import type { ContactData, SiteSettings } from "@/types/content";
import ContactForm from "../ui/ContactForm";

type Props = {
  data: ContactData;
  contact: SiteSettings["data"]["contact"];
  privacyNotice: SiteSettings["data"]["privacy_notice"];
};

const Contact = ({ data, contact, privacyNotice }: Props) => {
  const { heading, body, form } = data;
  const responseTime = data.response_time_text;
  const whatHappensNext = data.what_happens_next;

  // The API sends E.164 (+442079460958). Show it the UK way.
  const parsed = contact.phone
    ? parsePhoneNumberFromString(contact.phone)
    : undefined;
  const phoneDisplay = parsed?.formatNational() ?? contact.phone;

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="section-padding scroll-mt-20 bg-primary text-white"
    >
      <div className="section-inner grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16">
        <div className="lg:col-start-1 lg:row-start-1">
          <h2
            id="contact-heading"
            className="font-jakarta text-3xl font-bold leading-tight sm:text-4xl"
          >
            {heading}
          </h2>
          {body && (
            <p className="mt-4 max-w-prose text-base leading-relaxed text-text-light sm:text-lg">
              {body}
            </p>
          )}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ContactForm
            services={form.services}
            privacyNotice={privacyNotice}
            contactEmail={contact.email}
          />
        </div>

        <aside
          aria-label="What happens next and other ways to reach us"
          className="space-y-10 lg:col-start-1 lg:row-start-2"
        >
          <div>
            {(responseTime || whatHappensNext) && (
              <>
                <h3 className="font-jakarta text-lg font-bold">
                  What happens next
                </h3>
                <ol className="mt-4 space-y-4">
                  <li className="flex gap-4">
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-text-light text-sm font-semibold text-primary"
                    >
                      1
                    </span>
                    <div>
                      {responseTime && (
                        <p className="font-semibold">{responseTime}</p>
                      )}
                      {whatHappensNext && (
                        <p className="mt-1 text-sm leading-relaxed text-text-light sm:text-base">
                          {whatHappensNext}
                        </p>
                      )}
                    </div>
                  </li>
                </ol>
              </>
            )}
          </div>

          <div>
            <h3 className="font-jakarta text-lg font-bold">
              Prefer to write or call?
            </h3>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="text-sm text-text-light">Email</dt>
                <dd>{contact.email}</dd>
              </div>

              {contact.phone && (
                <div>
                  <dt className="text-sm text-text-light">Phone</dt>
                  <dd>
                    <p>{phoneDisplay}</p>
                  </dd>
                </div>
              )}

              {contact.working_hours.length > 0 && (
                <div>
                  <dt className="text-sm text-text-light">Hours</dt>
                  <dd>
                    {contact.working_hours.map(
                      ({ day, closed, opens, closes }) => (
                        <p key={day}>
                          {day}:{" "}
                          {closed
                            ? "Closed"
                            : [opens, closes]
                                .filter((time): time is string => Boolean(time))
                                .join(" - ")}
                        </p>
                      ),
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>
      <div className="border-t border-white/20 mt-8" />
    </section>
  );
};

export default Contact;
