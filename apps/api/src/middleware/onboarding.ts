import type { RequestHandler } from "express";

// Use after requireAuth; this check does not replace resource authorization.
export const requireOnboarding: RequestHandler = async (request, response, next) => {
  const auth = request.auth;
  if (!auth) { response.status(401).json({ error: "Authentication required" }); return; }
  if (!auth.emailVerified) { response.status(403).json({ error: "Verified email and profile required" }); return; }
  try {
    const { data, error } = await auth.supabase.from("profiles").select("id").eq("id", auth.userId).maybeSingle();
    if (error) { response.status(503).json({ error: "Authorization service unavailable" }); return; }
    if (!data) { response.status(403).json({ error: "Verified email and profile required" }); return; }
    next();
  } catch {
    response.status(503).json({ error: "Authorization service unavailable" });
  }
};
