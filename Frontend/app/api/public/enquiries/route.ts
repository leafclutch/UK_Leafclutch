import { isIP } from "node:net";
import { API_BASE_URL } from "@/lib/api/config";
import type { ApiErrorBody } from "@/lib/api/types";

const RESPONSE_HEADERS = [
  "content-type",
  "retry-after",
  "x-request-id",
  "ratelimit-limit",
  "ratelimit-remaining",
  "ratelimit-reset",
];

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    const requestId = crypto.randomUUID();
    const body: ApiErrorBody = {
      error: {
        code: "malformed_request",
        message: "Request body must be JSON.",
        request_id: requestId,
      },
    };

    return Response.json(body, {
      status: 400,
      headers: { "X-Request-ID": requestId },
    });
  }

  const body = await request.text();
  const requestId = crypto.randomUUID();
  // Trust this header only when the ingress proxy overwrites it with the visitor IP.
  const clientIp = request.headers.get("CF-Connecting-IP")?.trim();
  const sharedSecret = process.env.BFF_SHARED_SECRET;

  if (!clientIp || isIP(clientIp) === 0 || !sharedSecret?.trim()) {
    const errorBody: ApiErrorBody = {
      error: {
        code: "dependency_unavailable",
        message: "The enquiry service is temporarily unavailable.",
        request_id: requestId,
      },
    };

    return Response.json(errorBody, {
      status: 503,
      headers: { "X-Request-ID": requestId },
    });
  }

  try {
    const apiResponse = await fetch(
      `${API_BASE_URL.replace(/\/+$/, "")}/api/v1/public/enquiries`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": contentType,
          "X-BFF-Secret": sharedSecret,
          "X-Client-IP": clientIp,
        },
        body,
        cache: "no-store",
      },
    );

    const headers = new Headers();
    for (const name of RESPONSE_HEADERS) {
      const value = apiResponse.headers.get(name);
      if (value) headers.set(name, value);
    }

    return new Response(apiResponse.body, {
      status: apiResponse.status,
      headers,
    });
  } catch (error) {
    console.error("Enquiry API proxy request failed:", error);

    const errorBody: ApiErrorBody = {
      error: {
        code: "dependency_unavailable",
        message: "The enquiry service is temporarily unavailable.",
        request_id: requestId,
      },
    };

    return Response.json(errorBody, {
      status: 502,
      headers: { "X-Request-ID": requestId },
    });
  }
}
