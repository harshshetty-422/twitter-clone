"use client";

import type { ApiErrorCode, ApiSuccess } from "@twitter-clone/shared";
import { createClient } from "@/lib/supabase/client";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type ErrorCode = ApiErrorCode | "AUTH_REQUIRED" | "AUTH_UNAVAILABLE" | "NETWORK_ERROR" | "INVALID_RESPONSE" | "INVALID_CONFIGURATION" | "INVALID_REQUEST" | "CANCELLED";

export class ApiClientError extends Error {
  constructor(public readonly code: ErrorCode, public readonly status: number | null, message: string) {
    super(message);
    this.name = "ApiClientError";
  }
}

type Options<TBody> = { method?: Method; body?: TBody; signal?: AbortSignal; idempotencyKey?: string; expectNoContent?: boolean };
type SessionClient = Pick<ReturnType<typeof createClient>, "auth">;
const knownCodes = new Set<string>(["INVALID_REQUEST", "VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT", "PAYLOAD_TOO_LARGE", "RATE_LIMITED", "INTERNAL_ERROR", "SERVICE_UNAVAILABLE"]);

export function apiOrigin(): string {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_API_URL ?? "");
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
    return url.origin;
  } catch {
    throw new ApiClientError("INVALID_CONFIGURATION", null, "API configuration is invalid.");
  }
}

function requestUrl(path: string): string {
  const origin = apiOrigin();
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(path)) throw new ApiClientError("INVALID_REQUEST", null, "Invalid API path.");
  const url = new URL(path, origin);
  if (url.origin !== origin || url.hash) throw new ApiClientError("INVALID_REQUEST", null, "Invalid API path.");
  return url.href;
}

function cancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
}

// The validator must check the response data shape before it is returned as T.
export function createApiClient(expectedUserId: string, supabase?: SessionClient, isActive: () => boolean = () => true) {
  return {
    async request<T, TBody = never>(path: string, isData: (value: unknown) => value is T, options: Options<TBody> = {}): Promise<T> {
      const url = requestUrl(path);
      if (!isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      cancelled(options.signal);
      let token: string | undefined;
      try {
        const { data, error } = await (supabase ?? createClient()).auth.getSession();
        if (error) throw error;
        if (data.session && data.session.user.id !== expectedUserId) throw new ApiClientError("AUTH_REQUIRED", 401, "Authentication required.");
        token = data.session?.access_token;
      } catch (error) {
        cancelled(options.signal);
        if (error instanceof ApiClientError) throw error;
        throw new ApiClientError("AUTH_UNAVAILABLE", null, "Unable to read the current session.");
      }
      cancelled(options.signal);
      if (!isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      if (!token) throw new ApiClientError("AUTH_REQUIRED", 401, "Authentication required.");
      let body: string | FormData | undefined;
      if (options.body !== undefined) {
        try { body = options.body instanceof FormData ? options.body : JSON.stringify(options.body); } catch { throw new ApiClientError("INVALID_REQUEST", null, "Request body is invalid."); }
        if (body === undefined) throw new ApiClientError("INVALID_REQUEST", null, "Request body is invalid.");
      }
      let response: Response;
      try {
        response = await fetch(url, { method: options.method ?? "GET", headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body === undefined || body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}) }, body, signal: options.signal, redirect: "error", cache: "no-store", credentials: "omit" });
      } catch {
        cancelled(options.signal);
        throw new ApiClientError("NETWORK_ERROR", null, "Unable to reach the API.");
      }
      cancelled(options.signal);
      if (!isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      if (response.redirected || (response.status >= 300 && response.status < 400) || (response.url && new URL(response.url).origin !== apiOrigin())) throw new ApiClientError("INVALID_RESPONSE", response.status, "The API returned an invalid response.");
      if (response.status === 204 && options.method === "DELETE" && options.expectNoContent && isData(undefined)) return undefined as T;
      let payload: unknown;
      try { payload = await response.json(); } catch {
        cancelled(options.signal);
        throw new ApiClientError("INVALID_RESPONSE", response.status, "The API returned an invalid response.");
      }
      cancelled(options.signal);
      if (!isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      if (!response.ok) {
        const error = typeof payload === "object" && payload !== null && "error" in payload ? payload.error : null;
        if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" && knownCodes.has(error.code) && "message" in error && typeof error.message === "string") {
          throw new ApiClientError(error.code as ApiErrorCode, response.status, "The API request failed.");
        }
        throw new ApiClientError("INVALID_RESPONSE", response.status, "The API returned an invalid response.");
      }
      let valid = false;
      try { valid = typeof payload === "object" && payload !== null && "data" in payload && isData(payload.data); } catch { /* Treat validator failures as invalid responses. */ }
      if (!valid) throw new ApiClientError("INVALID_RESPONSE", response.status, "The API returned an invalid response.");
      return (payload as ApiSuccess<T>).data;
    },
  };
}
