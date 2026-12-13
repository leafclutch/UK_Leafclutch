import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/public/enquiries/route";

vi.mock("@/lib/api/config", () => ({
  API_BASE_URL: "https://backend.example.test///",
}));

const BACKEND_URL = "https://backend.example.test/api/v1/public/enquiries";
const BFF_SECRET = "test-bff-secret";
const fetchMock = vi.fn<typeof fetch>();

const enquiryPayload = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: null,
  service_id: null,
  message: "I would like to discuss a project.",
  consent: true,
  consent_notice_version_id: "00000000-0000-4000-8000-000000000001",
  source_page: "/contact",
  honeypot: "",
  turnstile_token: "test-turnstile-token",
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("BFF_SHARED_SECRET", BFF_SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function makeRequest(
  body = JSON.stringify(enquiryPayload),
  headerOverrides: Record<string, string | null> = {},
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "CF-Connecting-IP": "203.0.113.10",
  });

  for (const [name, value] of Object.entries(headerOverrides)) {
    if (value === null) {
      headers.delete(name);
    } else {
      headers.set(name, value);
    }
  }

  return new Request("http://localhost/api/public/enquiries", {
    method: "POST",
    headers,
    body,
  });
}

async function expectUnavailable(response: Response) {
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({
    error: {
      code: "dependency_unavailable",
      message: "The enquiry service is temporarily unavailable.",
      request_id: expect.any(String),
    },
  });
  expect(response.headers.get("x-request-id")).toEqual(expect.any(String));
}

describe("POST /api/public/enquiries", () => {
  it("forwards the request, trusted IPv4 address, and BFF secret to the backend", async () => {
    const rawBody = JSON.stringify(enquiryPayload, null, 2);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: "received" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const response = await POST(
      makeRequest(rawBody, {
        "CF-Connecting-IP": "203.0.113.25",
        "X-Client-IP": "198.51.100.50",
        "X-Forwarded-For": "192.0.2.99",
      }),
    );

    expect(response.status).toBe(201);
    expect(fetchMock).toHaveBeenCalledWith(
      BACKEND_URL,
      expect.objectContaining({
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-BFF-Secret": BFF_SECRET,
          "X-Client-IP": "203.0.113.25",
        },
        body: rawBody,
        cache: "no-store",
      }),
    );
  });

  it("forwards a valid IPv6 address as the client IP", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));

    await POST(
      makeRequest(undefined, { "CF-Connecting-IP": "2001:db8::1234" }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      BACKEND_URL,
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-Client-IP": "2001:db8::1234",
        }),
      }),
    );
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["whitespace-only", "   "],
  ] as const)(
    "fails closed when the BFF secret is %s",
    async (_description, secret) => {
      if (secret === undefined) {
        delete process.env.BFF_SHARED_SECRET;
      } else {
        vi.stubEnv("BFF_SHARED_SECRET", secret);
      }

      const response = await POST(makeRequest());

      await expectUnavailable(response);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("does not accept a browser-supplied BFF secret when the environment secret is missing", async () => {
    delete process.env.BFF_SHARED_SECRET;

    const response = await POST(
      makeRequest(undefined, { "X-BFF-Secret": "browser-supplied-secret" }),
    );

    await expectUnavailable(response);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", null],
    ["invalid", "not-an-ip"],
    ["out-of-range IPv4", "203.0.113.999"],
    ["malformed IPv6", "2001:::1"],
  ] as const)(
    "fails closed for a %s CF-Connecting-IP value",
    async (_description, ip) => {
      const response = await POST(
        makeRequest(undefined, { "CF-Connecting-IP": ip }),
      );

      await expectUnavailable(response);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("rejects a request that does not use a JSON content type", async () => {
    const response = await POST(
      makeRequest(undefined, { "Content-Type": "text/plain" }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: {
        code: "malformed_request",
        message: "Request body must be JSON.",
        request_id: expect.any(String),
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards successful backend responses and only the allowed headers", async () => {
    const responseBody = JSON.stringify({ status: "received" });
    fetchMock.mockResolvedValue(
      new Response(responseBody, {
        status: 201,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": "15",
          "X-Request-ID": "req-123",
          "RateLimit-Limit": "10",
          "RateLimit-Remaining": "9",
          "RateLimit-Reset": "30",
          "X-Internal-Trace": "do-not-forward",
        },
      }),
    );

    const response = await POST(makeRequest());

    expect(response.status).toBe(201);
    expect(await response.text()).toBe(responseBody);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("retry-after")).toBe("15");
    expect(response.headers.get("x-request-id")).toBe("req-123");
    expect(response.headers.get("ratelimit-limit")).toBe("10");
    expect(response.headers.get("ratelimit-remaining")).toBe("9");
    expect(response.headers.get("ratelimit-reset")).toBe("30");
    expect(response.headers.has("x-internal-trace")).toBe(false);
  });

  it("forwards backend error status, body, and supported headers", async () => {
    const responseBody = JSON.stringify({
      error: { code: "rate_limited", message: "Try again later." },
    });
    fetchMock.mockResolvedValue(
      new Response(responseBody, {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": "60",
          "X-Request-ID": "req-429",
          "X-Internal-Trace": "do-not-forward",
        },
      }),
    );

    const response = await POST(makeRequest());

    expect(response.status).toBe(429);
    expect(await response.text()).toBe(responseBody);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("x-request-id")).toBe("req-429");
    expect(response.headers.has("x-internal-trace")).toBe(false);
  });

  it("returns a 502 when the backend fetch rejects", async () => {
    fetchMock.mockRejectedValue(new Error("Connection failed."));

    const response = await POST(makeRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: {
        code: "dependency_unavailable",
        message: "The enquiry service is temporarily unavailable.",
        request_id: expect.any(String),
      },
    });
    expect(response.headers.get("x-request-id")).toEqual(expect.any(String));
  });
});
