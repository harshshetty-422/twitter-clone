import { isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import type { RequestHandler } from "express";
import { getSupabaseConfig, type SupabaseConfig } from "../config/supabase.js";
import { createRequestSupabaseClient } from "../lib/supabase.js";
import { sendApiError } from "./errors.js";
import { limitAuthenticatedMutation } from "./rate-limit.js";

type Dependencies = {
  getConfig: () => SupabaseConfig | null;
  createClient: typeof createRequestSupabaseClient;
};

export function createAuthMiddleware(
  dependencies: Dependencies = { getConfig: getSupabaseConfig, createClient: createRequestSupabaseClient },
): RequestHandler {
  return async (request, response, next) => {
    const authorization = request.get("authorization");
    const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i);
    const token = match?.[1];
    if (!token) {
      sendApiError(response, "UNAUTHORIZED");
      return;
    }

    const config = dependencies.getConfig();
    if (!config) {
      sendApiError(response, "INTERNAL_ERROR");
      return;
    }

    try {
      const supabase = dependencies.createClient(config, token);
      // getUser validates the supplied token with Supabase Auth. Decoded JWT
      // claims and caller-provided identity are never used for authentication.
      const { data, error } = await supabase.auth.getUser(token);
      if (error) {
        const invalidCredentials = isAuthSessionMissingError(error) ||
          (isAuthApiError(error) && [400, 401, 403].includes(error.status ?? 0) &&
            error.code !== "invalid_api_key" && error.code !== "api_key_invalid");
        sendApiError(response, invalidCredentials ? "UNAUTHORIZED" : "SERVICE_UNAVAILABLE");
        return;
      }
      if (!data.user?.id || data.user.is_anonymous) {
        sendApiError(response, "UNAUTHORIZED");
        return;
      }
      request.auth = { userId: data.user.id, emailVerified: Boolean(data.user.email && data.user.email_confirmed_at), supabase };
      // This establishes identity only; routes must still check onboarding and
      // resource authorization, with database RLS as an additional boundary.
      if (["POST", "PATCH", "PUT", "DELETE"].includes(request.method)) { limitAuthenticatedMutation(request, response, next); return; }
      next();
    } catch {
      sendApiError(response, "SERVICE_UNAVAILABLE");
    }
  };
}

export const requireAuth = createAuthMiddleware();
