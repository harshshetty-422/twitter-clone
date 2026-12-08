import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getOnboardingStatus } from "./onboarding-status";

// Call inside the page's request-time Suspense boundary before private content.
// Unavailable is returned instead of redirecting so service errors cannot loop.
export async function getProtectedPageAccess(clientFactory: () => Promise<SupabaseClient> = createClient): Promise<"authorized" | "unavailable" | "login" | "onboarding"> {
  let status: Awaited<ReturnType<typeof getOnboardingStatus>>;
  try { status = await getOnboardingStatus(await clientFactory()); } catch { status = "unavailable"; }
  if (status === "unauthenticated") return "login";
  if (status === "incomplete") return "onboarding";
  return status === "complete" ? "authorized" : "unavailable";
}
