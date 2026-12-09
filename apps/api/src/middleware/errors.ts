import type { ApiError, ApiErrorCode } from "@twitter-clone/shared";
import type { ErrorRequestHandler, Response } from "express";
import { ZodError } from "zod";

const errors = {
  INVALID_REQUEST: [400, "Invalid request"],
  VALIDATION_ERROR: [400, "Validation failed"],
  UNAUTHORIZED: [401, "Authentication required"],
  FORBIDDEN: [403, "Forbidden"],
  NOT_FOUND: [404, "Resource not found"],
  CONFLICT: [409, "Resource conflict"],
  PAYLOAD_TOO_LARGE: [413, "Request body too large"],
  RATE_LIMITED: [429, "Too many requests"],
  INTERNAL_ERROR: [500, "Internal server error"],
  SERVICE_UNAVAILABLE: [503, "Service unavailable"],
} as const satisfies Record<ApiErrorCode, readonly [number, string]>;

export function sendApiError(response: Response, code: ApiErrorCode, details?: ApiError["error"]["details"]) {
  const [status, message] = errors[code];
  const body: ApiError = { error: { code, message, ...(details ? { details } : {}) } };
  return response.status(status).json(body);
}

export const handleApiError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) { next(error); return; }
  if (error instanceof ZodError) {
    // Never return Zod's messages: custom refinements can contain sensitive values.
    const details = error.issues.map((issue) => ({
      path: issue.path.filter((part): part is string | number => typeof part === "string" || typeof part === "number"),
      message: "Invalid value",
    }));
    sendApiError(response, "VALIDATION_ERROR", details);
    return;
  }
  if (error instanceof SyntaxError && "type" in error && error.type === "entity.parse.failed") {
    sendApiError(response, "INVALID_REQUEST");
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
    sendApiError(response, "PAYLOAD_TOO_LARGE");
    return;
  }
  sendApiError(response, "INTERNAL_ERROR");
};
