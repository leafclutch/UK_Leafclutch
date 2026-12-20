import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import ContactForm from "@/components/ui/ContactForm";
import { ApiError, type ApiErrorCode } from "@/lib/api/errors";
import { submitEnquiry } from "@/lib/content/enquiries";
import type { ServiceOption, SiteSettings } from "@/types/content";

const testDoubles = vi.hoisted(() => {
  const originalKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-site-key";
  return {
    originalTurnstileSiteKey: originalKey,
    turnstileReset: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
  };
});

vi.mock("@/lib/content/enquiries", () => ({
  submitEnquiry: vi.fn(),
}));

vi.mock("@marsidev/react-turnstile", async () => {
  const React = await import("react");

  return {
    Turnstile: React.forwardRef<
      { reset: () => void },
      { onSuccess: (token: string) => void }
    >(function MockTurnstile({ onSuccess }, ref) {
      React.useImperativeHandle(ref, () => ({
        reset: testDoubles.turnstileReset,
      }));

      return React.createElement(
        "button",
        {
          type: "button",
          onClick: () => onSuccess("test-turnstile-token"),
        },
        "Complete spam check",
      );
    }),
  };
});

vi.mock("react-hot-toast", () => ({
  default: {
    success: testDoubles.toastSuccess,
    error: testDoubles.toastError,
  },
}));

const services: ServiceOption[] = [
  { id: "web-development", label: "Web development" },
];

const privacyNotice: NonNullable<SiteSettings["data"]["privacy_notice"]> = {
  version_id: "privacy-v1",
  version_label: "Version 1",
  title: "Privacy policy",
  path: "/privacy",
};

const consentLabel =
  "I agree to the privacy notice and consent to my details being used to respond to this enquiry.";

afterAll(() => {
  if (testDoubles.originalTurnstileSiteKey === undefined) {
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  } else {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY =
      testDoubles.originalTurnstileSiteKey;
  }
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(submitEnquiry).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

function renderContactForm() {
  return render(
    <ContactForm
      services={services}
      privacyNotice={privacyNotice}
      contactEmail="hello@example.com"
    />,
  );
}

function submitForm() {
  fireEvent.submit(screen.getByRole("form", { name: "Enquiry form" }));
}

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    screen.getByRole("textbox", { name: "Name" }),
    "Ada Lovelace",
  );
  await user.type(
    screen.getByRole("textbox", { name: "Email" }),
    "ada@example.com",
  );
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "I would like to discuss a project.",
  );
}

async function completeValidForm(user: ReturnType<typeof userEvent.setup>) {
  await fillRequiredFields(user);
  await user.click(screen.getByRole("radio", { name: "Web development" }));
  await user.click(screen.getByRole("checkbox", { name: consentLabel }));
  await user.click(screen.getByRole("button", { name: "Complete spam check" }));
}

describe("ContactForm", () => {
  it("renders accessible fields, required indicators, consent, and submit control", () => {
    renderContactForm();

    expect(
      screen.getByRole("form", { name: "Enquiry form" }),
    ).toBeInTheDocument();

    const name = screen.getByRole("textbox", { name: "Name" });
    const email = screen.getByRole("textbox", { name: "Email" });
    const company = screen.getByRole("textbox", {
      name: "Company (optional)",
    });
    const message = screen.getByRole("textbox", { name: "Message" });

    expect(name).toHaveAttribute("type", "text");
    expect(name).toBeRequired();
    expect(email).toHaveAttribute("type", "email");
    expect(email).toBeRequired();
    expect(company).toHaveAttribute("type", "text");
    expect(company).not.toBeRequired();
    expect(message).toBeRequired();
    expect(
      screen.getByRole("radio", { name: "Web development" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Something else" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: consentLabel })).toBeRequired();
    expect(
      screen.getByRole("link", { name: "Privacy policy" }),
    ).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("button", { name: "Send enquiry" })).toBeEnabled();
  });

  it("shows required field errors and does not submit an empty form", () => {
    renderContactForm();

    submitForm();

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter a message.")).toBeInTheDocument();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("shows an email format error and does not submit", async () => {
    const user = userEvent.setup();
    renderContactForm();
    await fillRequiredFields(user);
    await user.clear(screen.getByRole("textbox", { name: "Email" }));
    await user.type(
      screen.getByRole("textbox", { name: "Email" }),
      "not-an-email",
    );
    await user.click(screen.getByRole("checkbox", { name: consentLabel }));

    submitForm();

    expect(
      screen.getByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("shows a consent error when required fields are complete but consent is unchecked", async () => {
    const user = userEvent.setup();
    renderContactForm();
    await fillRequiredFields(user);

    submitForm();

    expect(
      screen.getByText("Consent is required to send your enquiry."),
    ).toBeInTheDocument();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("keeps the honeypot hidden and outside the tab order", () => {
    const { container } = renderContactForm();

    const honeypot = container.querySelector<HTMLInputElement>(
      'input[name="honeypot"]',
    );

    expect(screen.queryByRole("textbox", { name: "Website" })).toBeNull();
    expect(honeypot).not.toBeNull();

    if (!honeypot) {
      throw new Error("Honeypot input was not rendered.");
    }

    expect(honeypot.parentElement?.parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(honeypot).toHaveAttribute("tabindex", "-1");
  });

  // discarding the filled honeypot enquiry is handled by the backend, so we just need to ensure that the form forwards the honeypot value.
  it("forwards a filled honeypot without requiring a Turnstile token", async () => {
    const user = userEvent.setup();
    const { container } = renderContactForm();

    await fillRequiredFields(user);
    await user.click(screen.getByRole("checkbox", { name: consentLabel }));

    const honeypot = container.querySelector<HTMLInputElement>(
      'input[name="honeypot"]',
    );

    if (!honeypot) {
      throw new Error("Honeypot input was not rendered.");
    }

    fireEvent.change(honeypot, { target: { value: "spam" } });
    submitForm();

    expect(submitEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({
        honeypot: "spam",
        turnstile_token: "",
      }),
    );
  });

  it("requires a Turnstile token when the honeypot is empty", async () => {
    const user = userEvent.setup();
    renderContactForm();
    await fillRequiredFields(user);
    await user.click(screen.getByRole("checkbox", { name: consentLabel }));

    submitForm();

    expect(
      screen.getByText("Complete the spam check before sending."),
    ).toBeInTheDocument();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("keeps the honeypot hidden and outside the tab order", () => {
    const { container } = renderContactForm();
    const honeypot = container.querySelector<HTMLInputElement>(
      'input[name="honeypot"]',
    );

    expect(screen.queryByRole("textbox", { name: "Website" })).toBeNull();
    expect(honeypot).not.toBeNull();
    if (!honeypot) {
      throw new Error("Honeypot input was not rendered.");
    }

    expect(honeypot.parentElement?.parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(honeypot).toHaveAttribute("tabindex", "-1");

    fireEvent.change(honeypot, { target: { value: "spam" } });
    submitForm();

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(
      screen.queryByText("Complete the spam check before sending."),
    ).toBeNull();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it.each([
    {
      field: "name",
      value: "N".repeat(201),
      label: "Name",
      error: "Name must be 200 characters or fewer.",
    },
    {
      field: "name",
      value: "Ada\u0001Lovelace",
      label: "Name",
      error: "Name cannot contain control characters.",
    },
    {
      field: "email",
      value: `${"a".repeat(314)}@example.com`,
      label: "Email",
      error: "Email must be 320 characters or fewer.",
    },
    {
      field: "company",
      value: "C".repeat(201),
      label: "Company (optional)",
      error: "Company must be 200 characters or fewer.",
    },
    {
      field: "message",
      value: "M".repeat(5001),
      label: "Message",
      error: "Message must be 5,000 characters or fewer.",
    },
  ])("rejects invalid $field values", async ({ value, label, error }) => {
    const user = userEvent.setup();
    renderContactForm();
    await fillRequiredFields(user);
    await user.click(screen.getByRole("checkbox", { name: consentLabel }));
    fireEvent.change(screen.getByRole("textbox", { name: label }), {
      target: { value },
    });

    submitForm();

    expect(screen.getByText(error)).toBeInTheDocument();
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("submits valid trimmed values and resets the form after success", async () => {
    const user = userEvent.setup();
    vi.mocked(submitEnquiry).mockResolvedValue({ status: "received" });
    window.history.replaceState({}, "", "/contact");
    renderContactForm();

    await completeValidForm(user);
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await user.type(
      screen.getByRole("textbox", { name: "Name" }),
      "  Ada Lovelace  ",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Company (optional)" }),
      "  Leaf Clutch  ",
    );
    await user.clear(screen.getByRole("textbox", { name: "Message" }));
    await user.type(
      screen.getByRole("textbox", { name: "Message" }),
      "  I would like to discuss a project.  ",
    );

    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    await waitFor(() => {
      expect(submitEnquiry).toHaveBeenCalledWith({
        name: "Ada Lovelace",
        email: "ada@example.com",
        company: "Leaf Clutch",
        service_id: "web-development",
        message: "I would like to discuss a project.",
        consent: true,
        consent_notice_version_id: "privacy-v1",
        source_page: "/contact",
        honeypot: "",
        turnstile_token: "test-turnstile-token",
      });
      expect(testDoubles.toastSuccess).toHaveBeenCalledWith(
        "Thank you. Your enquiry has been received.",
      );
    });

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("");
    expect(
      screen.getByRole("textbox", { name: "Company (optional)" }),
    ).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("");
    expect(
      screen.getByRole("checkbox", { name: consentLabel }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Web development" }),
    ).not.toBeChecked();
    expect(testDoubles.turnstileReset).toHaveBeenCalledOnce();
  });

  it("shows a disabled loading button while submission is pending", async () => {
    const user = userEvent.setup();
    let resolveSubmission!: (value: { status: "received" }) => void;
    const pendingSubmission = new Promise<{ status: "received" }>((resolve) => {
      resolveSubmission = resolve;
    });
    vi.mocked(submitEnquiry).mockReturnValue(pendingSubmission);
    renderContactForm();

    await completeValidForm(user);
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();

    resolveSubmission({ status: "received" });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Send enquiry" }),
      ).toBeEnabled();
    });
  });

  it("shows API field errors and restores the submit state", async () => {
    const user = userEvent.setup();
    vi.mocked(submitEnquiry).mockRejectedValue(
      new ApiError({
        status: 422,
        code: "validation_error",
        message: "Some fields are invalid.",
        fields: { email: "This email address is not accepted." },
      }),
    );
    renderContactForm();

    await completeValidForm(user);
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    expect(
      await screen.findByText("This email address is not accepted."),
    ).toBeInTheDocument();
    expect(testDoubles.toastError).toHaveBeenCalledWith(
      "We couldn't send your enquiry. Please try again.",
    );
    expect(testDoubles.turnstileReset).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Send enquiry" })).toBeEnabled();
  });

  it.each([
    [
      "network_error",
      "Unable to connect. Please check your internet connection.",
    ],
    [
      "rate_limited",
      "Too many enquiries have been sent. Please try again later.",
    ],
    [
      "privacy_notice_changed",
      "The privacy notice has changed. Please refresh and try again.",
    ],
    ["turnstile_failed", "The spam check failed. Please complete it again."],
    [
      "dependency_unavailable",
      "The enquiry service is temporarily unavailable.",
    ],
    ["internal_error", "We couldn't send your enquiry. Please try again."],
  ] satisfies Array<[ApiErrorCode, string]>)(
    "shows the appropriate message for API error %s",
    async (code, message) => {
      const user = userEvent.setup();
      vi.mocked(submitEnquiry).mockRejectedValue(
        new ApiError({ status: 400, code, message: "Submission failed." }),
      );
      renderContactForm();

      await completeValidForm(user);
      await user.click(screen.getByRole("button", { name: "Send enquiry" }));

      await waitFor(() => {
        expect(testDoubles.toastError).toHaveBeenCalledWith(message);
      });
      expect(testDoubles.turnstileReset).toHaveBeenCalledOnce();
      expect(
        screen.getByRole("button", { name: "Send enquiry" }),
      ).toBeEnabled();
    },
  );

  it("shows a generic error and keeps the form values after a network failure", async () => {
    const user = userEvent.setup();
    vi.mocked(submitEnquiry).mockRejectedValue(new Error("Connection failed."));
    renderContactForm();

    await completeValidForm(user);
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));

    expect(testDoubles.toastError).toHaveBeenCalledWith(
      "An unexpected error occurred. Please try again.",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(
      "Ada Lovelace",
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(
      "ada@example.com",
    );
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
      "I would like to discuss a project.",
    );
    expect(testDoubles.turnstileReset).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Send enquiry" })).toBeEnabled();
  });
});
