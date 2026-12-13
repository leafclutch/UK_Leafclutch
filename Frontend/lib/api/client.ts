import { API_BASE_URL } from "./config";
import { ApiError } from "./errors";
import type { ApiErrorBody } from "./types";

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  next?: { revalidate?: number | false; tags?: string[] };
  signal?: AbortSignal;
  sameOrigin?: boolean;
};

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let res: Response;

  try {
    const url = options.sameOrigin ? path : `${API_BASE_URL}${path}`;
    res = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      next: options.next,
      signal: options.signal,
    });
  } catch {
    throw new ApiError({
      status: 0,
      code: "network_error",
      message: "Could not reach the server.",
    });
  }

  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = await res.json();
    } catch {
      // response wasn't JSON, fall through to the generic error below
    }

    const retryAfter = Number(res.headers.get("Retry-After"));

    throw new ApiError({
      status: res.status,
      code: body?.error.code ?? "internal_error",
      message: body?.error.message ?? "Something went wrong.",
      fields: body?.error.fields,
      details: body?.error.details,
      requestId: body?.error.request_id,
      retryAfter:
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    });
  }

  return (await res.json()) as T;
}
