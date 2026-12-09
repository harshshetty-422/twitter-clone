import type { RequestHandler } from "express";
import { sendApiError } from "./errors.js";

// Use after requireAuth; this check does not replace resource authorization.
export const requireOnboarding: RequestHandler = async (request, response, next) => {
  const auth = request.auth;
  if (!auth) { sendApiError(response, "UNAUTHORIZED"); return; }
  if (!auth.emailVerified) { sendApiError(response, "FORBIDDEN"); return; }
  try {
    const { data, error } = await auth.supabase.from("profiles").select("id").eq("id", auth.userId).maybeSingle();
    if (error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!data) { sendApiError(response, "FORBIDDEN"); return; }
    next();
  } catch {
    sendApiError(response, "SERVICE_UNAVAILABLE");
  }
};
