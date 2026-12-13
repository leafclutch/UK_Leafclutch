import type { ApiSchemas } from "./types"

export type ApiErrorCode = ApiSchemas["Error"]["code"]
export type ApiFieldErrors = NonNullable<ApiSchemas["Error"]["fields"]>
export type ApiErrorDetails = NonNullable<ApiSchemas["Error"]["details"]>
export type ApiErrorPayload = ApiSchemas["ErrorResponse"]

type ApiErrorInit = {
  status: number
  code: string
  message: string
  fields?: ApiFieldErrors
  details?: ApiErrorDetails
  requestId?: string
  cause?: unknown
}

/**
 * One error type for transport, contract and configuration failures.
 *
 * `status` is 0 when the request never reached the API. The UI can use `code`
 * to decide what to reload, and `fields` to put messages on the right inputs.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: ApiFieldErrors
  readonly details?: ApiErrorDetails
  readonly requestId?: string

  constructor({ status, code, message, fields, details, requestId, cause }: ApiErrorInit) {
    super(message, { cause })
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.fields = fields
    this.details = details
    this.requestId = requestId
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readFieldErrors(value: unknown): ApiFieldErrors | undefined {
  if (!isRecord(value)) return undefined

  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  )

  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function readDetails(value: unknown): ApiErrorDetails | undefined {
  return isRecord(value) ? value : undefined
}

/** Parse the documented `{error: {...}}` envelope without trusting the body. */
export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (!isRecord(value) || !isRecord(value.error)) return false

  const error = value.error
  return typeof error.code === "string" && typeof error.message === "string"
}

export function toApiError(status: number, payload: unknown, headerRequestId?: string): ApiError {
  if (isApiErrorPayload(payload)) {
    const { code, message, fields, details, request_id } = payload.error

    return new ApiError({
      status,
      code,
      message,
      fields: readFieldErrors(fields),
      details: readDetails(details),
      requestId: request_id || headerRequestId,
    })
  }

  return new ApiError({
    status,
    code: status >= 500 ? "internal_error" : "malformed_request",
    message:
      status >= 500
        ? "The service is unavailable. Please try again."
        : "The request could not be completed.",
    requestId: headerRequestId,
  })
}

export type ApiErrorKind =
  | "unauthenticated"
  | "idle"
  | "mfa"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "rate_limited"
  | "unavailable"
  | "network"
  | "server"
  | "unknown"

export type ApiErrorAction = "sign-in" | "dashboard" | "reload" | "retry" | "none"

export type ApiErrorPresentation = {
  kind: ApiErrorKind
  title: string
  description: string
  action: ApiErrorAction
  reference?: string
}

const ACTION_LABEL: Record<ApiErrorAction, string> = {
  "sign-in": "Sign in again",
  dashboard: "Back to the dashboard",
  reload: "Reload latest",
  retry: "Try again",
  none: "",
}

export function apiErrorActionLabel(action: ApiErrorAction): string {
  return ACTION_LABEL[action]
}

/**
 * Turn a contract error into copy the staff UI can render.
 *
 * The backend message is already written for staff, so most codes keep it.
 * Auth failures use fixed copy because the backend text is for API clients.
 */
export function describeApiError(error: unknown): ApiErrorPresentation {
  if (!isApiError(error)) {
    return {
      kind: "unknown",
      title: "Something went wrong",
      description: "The page could not be completed. Try again.",
      action: "retry",
    }
  }

  const reference = error.requestId

  if (error.status === 0) {
    if (error.code === "request_cancelled") {
      return {
        kind: "unknown",
        title: "Request cancelled",
        description: "The request was cancelled before it finished.",
        action: "retry",
        reference,
      }
    }

    return {
      kind: "network",
      title: error.code === "request_timeout" ? "The service took too long" : "Connection problem",
      description:
        error.code === "request_timeout"
          ? "No response arrived in time. Try again."
          : "We could not reach the service. Check your connection and try again.",
      action: "retry",
      reference,
    }
  }

  if (error.status === 401) {
    return {
      kind: error.code === "session_idle" ? "idle" : "unauthenticated",
      title: error.code === "session_idle" ? "Signed out after 12 hours" : "Your session has ended",
      description: "Sign in again to continue.",
      action: "sign-in",
      reference,
    }
  }

  if (error.status === 403) {
    return error.code === "mfa_required"
      ? {
          kind: "mfa",
          title: "Two-step verification required",
          description: "Sign in again and enter the code from your authenticator app.",
          action: "sign-in",
          reference,
        }
      : {
          kind: "forbidden",
          title: "You do not have access",
          description: "Your role does not allow this action. Nothing was changed.",
          action: "dashboard",
          reference,
        }
  }

  if (error.status === 404) {
    return {
      kind: "not_found",
      title: "Not found",
      description: error.message,
      action: "dashboard",
      reference,
    }
  }

  if (error.status === 409) {
    if (error.code === "version_conflict") {
      return {
        kind: "conflict",
        title: "Someone else changed this",
        description: "Reload the latest version before saving again. Your change was not applied.",
        action: "reload",
        reference,
      }
    }

    const titles: Record<string, string> = {
      approval_required: "Approval required",
      approval_expired: "Approval has expired",
      invalid_state: "That action is not available",
      email_conflict: "That email is already in use",
      category_in_use: "That category is in use",
      media_in_use: "That file is in use",
      last_admin: "The last Admin cannot be removed",
      privacy_unavailable: "Privacy notice unavailable",
      privacy_notice_changed: "The privacy notice changed",
    }

    return {
      kind: "conflict",
      title: titles[error.code] ?? "Could not complete this change",
      description: error.message,
      action: "none",
      reference,
    }
  }

  if (error.status === 422) {
    return {
      kind: "validation",
      title: "Check the highlighted fields",
      description: error.message,
      action: "none",
      reference,
    }
  }

  if (error.status === 429) {
    return {
      kind: "rate_limited",
      title: "Too many requests",
      description: error.message,
      action: "retry",
      reference,
    }
  }

  if (error.status === 503) {
    return {
      kind: "unavailable",
      title: "The service is unavailable",
      description: "We could not load or save this right now. Try again in a moment.",
      action: "retry",
      reference,
    }
  }

  if (error.status >= 500) {
    return {
      kind: "server",
      title: "Something went wrong",
      description: "The request could not be completed. Try again.",
      action: "retry",
      reference,
    }
  }

  return {
    kind: "unknown",
    title: "That did not work",
    description: error.message,
    action: "none",
    reference,
  }
}
