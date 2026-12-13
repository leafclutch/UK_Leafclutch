"use client";

import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { SyntheticEvent, useRef, useState } from "react";
import { submitEnquiry } from "@/lib/content/enquiries";
import type { ServiceOption, SiteSettings } from "@/types/content";
import { ApiError } from "@/lib/api/errors";
import toast from "react-hot-toast";

const OTHER_SERVICE = "other";
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

type FieldName =
  | "name"
  | "email"
  | "company"
  | "message"
  | "consent"
  | "turnstile_token";

const FIELD_ORDER: FieldName[] = [
  "name",
  "email",
  "company",
  "message",
  "consent",
  "turnstile_token",
];

type Props = {
  services: ServiceOption[];
  privacyNotice: SiteSettings["data"]["privacy_notice"];
  contactEmail: string;
};

export default function ContactForm({
  services,
  privacyNotice,
  contactEmail,
}: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldName, string>>
  >({});

  const turnstileRef = useRef<TurnstileInstance | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);

  function showSubmissionError(message: string) {
    toast.error(message);
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!privacyNotice) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    const name = formData.get("name")?.toString().trim() ?? "";
    const email = formData.get("email")?.toString().trim() ?? "";
    const company = formData.get("company")?.toString().trim() ?? "";
    const message = formData.get("message")?.toString().trim() ?? "";
    const honeypot = formData.get("honeypot")?.toString() ?? "";

    const errors: Partial<Record<FieldName, string>> = {};

    // Name validation
    if (!name) {
      errors.name = "Enter your name.";
    } else if (name.length > 200) {
      errors.name = "Name must be 200 characters or fewer.";
    } else if (/[\u0000-\u001f\u007f]/.test(name)) {
      errors.name = "Name cannot contain control characters.";
    }

    // Email validation
    const emailInput = form.elements.namedItem("email");
    const hasInvalidEmailFormat =
      emailInput instanceof HTMLInputElement &&
      emailInput.validity.typeMismatch;

    if (!email) {
      errors.email = "Enter your email address.";
    } else if (email.length > 320) {
      errors.email = "Email must be 320 characters or fewer.";
    } else if (hasInvalidEmailFormat) {
      errors.email = "Enter a valid email address.";
    }

    // Company validation
    if (company.length > 200) {
      errors.company = "Company must be 200 characters or fewer.";
    }

    // Message validation
    if (!message) {
      errors.message = "Enter a message.";
    } else if (message.length > 5000) {
      errors.message = "Message must be 5,000 characters or fewer.";
    }

    // Consent validation
    if (formData.get("consent") !== "on") {
      errors.consent = "Consent is required to send your enquiry.";
    }

    // Turnstile validation
    if (!honeypot && !turnstileToken) {
      errors.turnstile_token = "Complete the spam check before sending.";
    }

    setFieldErrors(errors);

    // Focus the first invalid field
    const firstInvalidField = FIELD_ORDER.find((field) => errors[field]);
    if (firstInvalidField) {
      if (firstInvalidField === "turnstile_token") {
        turnstileContainerRef.current?.focus();
      } else {
        const control = form.elements.namedItem(firstInvalidField);
        if (control instanceof HTMLElement) control.focus();
      }
      return;
    }

    setIsSubmitting(true);

    try {
      const selectedService = formData.get("service")?.toString();

      await submitEnquiry({
        name,
        email,
        company: company || null,
        service_id:
          selectedService && selectedService !== OTHER_SERVICE
            ? selectedService
            : null,
        message,
        consent: true,
        consent_notice_version_id: privacyNotice.version_id,
        source_page: window.location.pathname,
        honeypot,
        turnstile_token: turnstileToken,
      });

      toast.success("Thank you. Your enquiry has been received.");
      setFieldErrors({});
      form.reset();
      setTurnstileToken("");
      turnstileRef.current?.reset();
    } catch (error) {
      console.error("Enquiry submission failed:", error);

      if (error instanceof ApiError) {
        const serverErrors: Partial<Record<FieldName, string>> = {};
        for (const field of FIELD_ORDER) {
          if (error.fields?.[field]) serverErrors[field] = error.fields[field];
        }
        setFieldErrors(serverErrors);

        // Display API-level errors
        switch (error.code) {
          case "network_error":
            showSubmissionError(
              "Unable to connect. Please check your internet connection.",
            );
            break;

          case "rate_limited":
            showSubmissionError(
              "Too many enquiries have been sent. Please try again later.",
            );
            break;

          case "privacy_notice_changed":
            showSubmissionError(
              "The privacy notice has changed. Please refresh and try again.",
            );
            break;

          case "turnstile_failed":
            showSubmissionError(
              "The spam check failed. Please complete it again.",
            );
            break;

          case "dependency_unavailable":
            showSubmissionError(
              "The enquiry service is temporarily unavailable.",
            );
            break;

          default:
            showSubmissionError(
              "We couldn't send your enquiry. Please try again.",
            );
        }
      } else {
        showSubmissionError("An unexpected error occurred. Please try again.");
      }
      setTurnstileToken("");
      turnstileRef.current?.reset();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      aria-label="Enquiry form"
      onSubmit={handleSubmit}
      onChange={() => {
        setFieldErrors({});
      }}
      className="relative space-y-8 rounded-2xl px-4 sm:pl-8"
    >
      {/* Honeypot: off-screen, out of the tab order, hidden from screen readers. */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "-9999px",
          width: 1,
          height: 1,
          overflow: "hidden",
        }}
      >
        <label>
          Website
          <input
            type="text"
            name="honeypot"
            maxLength={200}
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </div>

      <div>
        <label htmlFor="enquiry-name" className="sr-only">
          Name
        </label>
        <input
          id="enquiry-name"
          name="name"
          type="text"
          placeholder="Your name"
          maxLength={200}
          required
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "enquiry-name-error" : undefined}
          className="input-field"
        />
        {fieldErrors.name && (
          <p id="enquiry-name-error" className="mt-1 text-sm text-white">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="enquiry-email" className="sr-only">
          Email
        </label>
        <input
          id="enquiry-email"
          name="email"
          type="email"
          placeholder="Your email address"
          maxLength={320}
          required
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={
            fieldErrors.email ? "enquiry-email-error" : undefined
          }
          className="input-field"
        />
        {fieldErrors.email && (
          <p id="enquiry-email-error" className="mt-1 text-sm text-white">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="enquiry-company" className="sr-only">
          Company (optional)
        </label>
        <input
          id="enquiry-company"
          name="company"
          type="text"
          placeholder="Company (optional)"
          maxLength={200}
          aria-invalid={Boolean(fieldErrors.company)}
          aria-describedby={
            fieldErrors.company ? "enquiry-company-error" : undefined
          }
          className="input-field"
        />
        {fieldErrors.company && (
          <p id="enquiry-company-error" className="mt-1 text-sm text-white">
            {fieldErrors.company}
          </p>
        )}
      </div>

      {services.length > 0 && (
        <fieldset>
          <legend className="text-sm font-semibold text-white">
            What do you need help with?
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {services.map((service) => (
              <label key={service.id} className="relative">
                <input
                  type="radio"
                  name="service"
                  value={service.id}
                  className="peer sr-only"
                />
                <span className="input-radio-button peer-checked:border-white peer-checked:bg-white peer-checked:text-primary peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-white peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-primary">
                  {service.label}
                </span>
              </label>
            ))}
            <label key={OTHER_SERVICE} className="relative">
              <input
                type="radio"
                name="service"
                value={OTHER_SERVICE}
                className="peer sr-only"
              />
              <span className="input-radio-button peer-checked:border-white peer-checked:bg-white peer-checked:text-primary peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-white peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-primary">
                Something else
              </span>
            </label>
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="enquiry-message" className="sr-only">
          Message
        </label>
        <p id="enquiry-message-hint" className="mt-0.5 mb-2 text-sm text-white">
          A few lines on what you are trying to do is plenty.
        </p>
        <textarea
          id="enquiry-message"
          name="message"
          required
          rows={5}
          maxLength={5000}
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={`enquiry-message-hint${fieldErrors.message ? " enquiry-message-error" : ""}`}
          placeholder="Tell us a little about your project"
          className="input-field input-field-textarea scroll-mt-28 resize-y"
        />
        {fieldErrors.message && (
          <p id="enquiry-message-error" className="mt-1 text-sm text-white">
            {fieldErrors.message}
          </p>
        )}
      </div>

      <div className="flex items-start gap-3">
        <input
          id="enquiry-consent"
          name="consent"
          type="checkbox"
          required
          aria-invalid={Boolean(fieldErrors.consent)}
          aria-describedby={
            fieldErrors.consent ? "enquiry-consent-error" : undefined
          }
          className="mt-1 size-4 accent-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
        />
        <div className="text-sm leading-relaxed text-text-light">
          <label htmlFor="enquiry-consent">
            I agree to the privacy notice and consent to my details being used
            to respond to this enquiry.
          </label>
          <p className="mt-1">
            Read our{" "}
            <Link
              href={privacyNotice?.path ?? "/privacy"}
              className="font-medium underline underline-offset-2 hover:no-underline"
            >
              {privacyNotice?.title ?? "Privacy Policy"}
            </Link>
          </p>
        </div>
      </div>
      {fieldErrors.consent && (
        <p id="enquiry-consent-error" className="-mt-6 text-sm text-white">
          {fieldErrors.consent}
        </p>
      )}

      <div>
        {TURNSTILE_SITE_KEY ? (
          <div
            ref={turnstileContainerRef}
            id="enquiry-turnstile"
            tabIndex={-1}
            aria-label="Spam protection"
            aria-describedby={
              fieldErrors.turnstile_token
                ? "enquiry-turnstile-error"
                : undefined
            }
          >
            <Turnstile
              ref={turnstileRef}
              siteKey={TURNSTILE_SITE_KEY}
              options={{ theme: "dark" }}
              onSuccess={(token) => {
                setTurnstileToken(token);
                setFieldErrors((current) => ({
                  ...current,
                  turnstile_token: undefined,
                }));
              }}
              onExpire={() => setTurnstileToken("")}
              onError={() => {
                setTurnstileToken("");
                toast.error(
                  "Spam protection couldn't be loaded. Please try again.",
                );
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-white">
            Enquiry submissions are unavailable because spam protection is not
            configured.
          </p>
        )}
        {fieldErrors.turnstile_token && (
          <p id="enquiry-turnstile-error" className="mt-1 text-sm text-white">
            {fieldErrors.turnstile_token}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={!privacyNotice || isSubmitting || !TURNSTILE_SITE_KEY}
        className="btn btn-invert pl-5 pr-2"
      >
        {isSubmitting ? "Sending..." : "Send enquiry"}
        <span
          aria-hidden="true"
          className="ml-4 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary"
        >
          <ArrowUpRightIcon size={18} className="text-white" />
        </span>
      </button>

      {!privacyNotice && (
        <p className="text-sm text-text-light">
          Enquiry submissions are unavailable because no privacy notice is
          currently published.
        </p>
      )}
    </form>
  );
}
