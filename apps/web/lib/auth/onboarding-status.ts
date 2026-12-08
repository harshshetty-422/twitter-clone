import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type OnboardingStatus = "unauthenticated" | "incomplete" | "complete" | "unavailable";

// getUser validates the session with Auth; profile lookup uses that same caller's RLS.
export async function getOnboardingStatus(supabase: SupabaseClient): Promise<OnboardingStatus> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) return error.name === "AuthSessionMissingError" || (error.status !== undefined && [400, 401, 403].includes(error.status)) ? "unauthenticated" : "unavailable";
    if (!user || !user.email || !user.email_confirmed_at || user.is_anonymous) return "unauthenticated";
    const { data, error: profileError } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
    if (profileError) return "unavailable";
    return data ? "complete" : "incomplete";
  } catch { return "unavailable"; }
}
