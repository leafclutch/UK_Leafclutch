import "server-only"

import { ApiError, toApiError } from "./errors"

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

export type ApiRequestOptions = {
  method?: ApiMethod
  body?: unknown
  /** Supabase access token, forwarded as a Bearer header. */
  token?: string
  /** Only for `POST /auth/audit`; never send it on ordinary requests. */
  bffSecret?: string
  headers?: Record<string, string>
  signal?: AbortSignal
  timeoutMs?: number
}

const API_PREFIX = "/api/v1"
const DEFAULT_TIMEOUT_MS = 30_000

function apiOrigin(): string {
  const origin = process.env.API_ORIGIN

  if (!origin) {
    throw new ApiError({
      status: 500,
      code: "configuration_error",
      message: "API_ORIGIN is not set for the admin BFF.",
    })
  }

  return origin.replace(/\/+$/, "")
}

function buildUrl(path: string): string {
  return `${apiOrigin()}${API_PREFIX}${path.startsWith("/") ? path : `/${path}`}`
}

function readPayload(text: string): unknown {
  if (text.length === 0) return null

  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/**
 * Server-side transport for the FastAPI contract.
 *
 * The browser never calls FastAPI directly: route handlers pass the session's
 * access token in, and the response is returned unchanged. Non-idempotent
 * writes are never retried here; the caller decides when a retry is safe.
 */
async function sendRequest(path: string, options: ApiRequestOptions): Promise<Response> {
  const headers = new Headers({
    Accept: "application/json",
    ...options.headers,
  })

  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json")
  }

  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`)
  }

  if (options.bffSecret) {
    headers.set("X-BFF-Secret", options.bffSecret)
  }

  const timeout = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout

  let response: Response

  try {
    response = await fetch(buildUrl(path), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      signal,
    })
  } catch (error) {
    // A configuration failure is our own ApiError and must keep its status.
    if (error instanceof ApiError) throw error

    // A caller-cancelled request (for example a superseded React Query signal)
    // is not a network fault and should not read as one.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError({
        status: 0,
        code: "request_cancelled",
        message: "The request was cancelled.",
        cause: error,
      })
    }

    const timedOut = error instanceof DOMException && error.name === "TimeoutError"

    throw new ApiError({
      status: 0,
      code: timedOut ? "request_timeout" : "network_error",
      message: timedOut
        ? "The service took too long to respond. Please try again."
        : "We could not reach the service. Check your connection and try again.",
      cause: error,
    })
  }

  const requestId = response.headers.get("X-Request-ID") ?? undefined

  if (!response.ok) {
    const payload = readPayload(await response.text())
    throw toApiError(response.status, payload, requestId)
  }

  return response
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await sendRequest(path, options)

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()

  // A 2xx that carries no body, or a body that is not JSON, breaks the
  // contract: reporting it as success would hide a real failure behind a
  // success toast.
  if (text.length === 0) {
    throw new ApiError({
      status: response.status,
      code: "invalid_response",
      message: "The service returned an empty response. Try again.",
    })
  }

  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    throw new ApiError({
      status: response.status,
      code: "invalid_response",
      message: "The service returned an unexpected response. Try again.",
    })
  }

  return payload as T
}

/** Read a binary or text response such as the enquiries CSV export. */
export async function apiRequestText(
  path: string,
  options: ApiRequestOptions = {},
): Promise<{ text: string; contentType: string | null; disposition: string | null }> {
  const response = await sendRequest(path, {
    ...options,
    // The shared transport defaults to JSON; a text export wants CSV.
    headers: { Accept: "text/csv", ...options.headers },
  })

  return {
    text: await response.text(),
    contentType: response.headers.get("Content-Type"),
    disposition: response.headers.get("Content-Disposition"),
  }
}
