import { isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import type { RequestHandler } from "express";
import { getSupabaseConfig, type SupabaseConfig } from "../config/supabase.js";
import { createRequestSupabaseClient } from "../lib/supabase.js";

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
      response.status(401).json({ error: "Authentication required" });
      return;
    }

    const config = dependencies.getConfig();
    if (!config) {
      response.status(500).json({ error: "Authentication is not configured" });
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
        response.status(invalidCredentials ? 401 : 503).json({
          error: invalidCredentials ? "Authentication required" : "Authentication service unavailable",
        });
        return;
      }
      if (!data.user?.id || data.user.is_anonymous) {
        response.status(401).json({ error: "Authentication required" });
        return;
      }
      request.auth = { userId: data.user.id, emailVerified: Boolean(data.user.email && data.user.email_confirmed_at), supabase };
      // This establishes identity only; routes must still check onboarding and
      // resource authorization, with database RLS as an additional boundary.
      next();
    } catch {
      response.status(503).json({ error: "Authentication service unavailable" });
    }
  };
}

export const requireAuth = createAuthMiddleware();
