import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "../../lib/api/client";
import { ApiError } from "../../lib/api/errors";

// Keep the API URL predictable across environments.
vi.mock("../../lib/api/config", () => ({
  API_BASE_URL: "https://api.example.com",
}));

describe("apiFetch", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("returns parsed JSON for a successful GET request", async () => {
    const responseData = { message: "Success" };

    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(responseData), { status: 200 }),
    );

    const result = await apiFetch<{ message: string }>("/api/test");

    expect(result).toEqual(responseData);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/test",
      expect.objectContaining({
        method: "GET",
        headers: { Accept: "application/json" },
      }),
    );
  });

  it("sends a POST request with a JSON body", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 201 }),
    );

    const payload = { name: "Susan", email: "test@example.com" };

    await apiFetch("/api/test", {
      method: "POST",
      body: payload,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/test",
      expect.objectContaining({
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );
  });

  it("uses the provided path for same-origin requests", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );

    await apiFetch("/api/public/enquiries", {
      method: "POST",
      sameOrigin: true,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/public/enquiries",
      expect.any(Object),
    );
  });

  it("converts network failures into ApiError", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const request = apiFetch("/api/test");

    await expect(request).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      code: "network_error",
      message: "Could not reach the server.",
    });

    await expect(request).rejects.toBeInstanceOf(ApiError);
  });

  it("preserves structured HTTP error information", async () => {
    const errorBody = {
      error: {
        code: "validation_error",
        message: "Invalid input.",
        fields: {
          email: "Invalid email address.",
        },
        details: {
          source: "validation",
        },
        request_id: "req-123",
      },
    };

    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(errorBody), { status: 400 }),
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      status: 400,
      code: "validation_error",
      message: "Invalid input.",
      fields: { email: "Invalid email address." },
      details: { source: "validation" },
      requestId: "req-123",
    });
  });

  it("extracts Retry-After from HTTP response headers", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "internal_error",
            message: "Too many requests.",
          },
        }),
        {
          status: 429,
          headers: { "Retry-After": "60" },
        },
      ),
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      status: 429,
      retryAfter: 60,
    });
  });

  it("uses generic error information when the response is not JSON", async () => {
    fetchMock.mockResolvedValue(
      new Response("Internal Server Error", { status: 500 }),
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      status: 500,
      code: "internal_error",
      message: "Something went wrong.",
    });
  });

  it("ignores invalid Retry-After values", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "internal_error",
            message: "Server error.",
          },
        }),
        {
          status: 503,
          headers: { "Retry-After": "invalid" },
        },
      ),
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      status: 503,
      retryAfter: undefined,
    });
  });
});
