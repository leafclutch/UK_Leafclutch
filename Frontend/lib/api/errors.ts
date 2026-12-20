import type { ApiErrorBody } from "./types";

export type ApiErrorCode = ApiErrorBody["error"]["code"] | "network_error";

type ApiErrorInit = {
  status: number;
  code: ApiErrorCode;
  message: string;
  fields?: Record<string, string>;
  details?: Record<string, unknown>;
  requestId?: string;
  retryAfter?: number;
};

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  fields?: Record<string, string>;
  details?: Record<string, unknown>;
  requestId?: string;
  retryAfter?: number;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.fields = init.fields;
    this.details = init.details;
    this.requestId = init.requestId;
    this.retryAfter = init.retryAfter;
  }
}