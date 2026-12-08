import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseConfig } from "../config/supabase.js";

// Never share this client between requests: its Authorization header belongs
// to exactly one caller and must be used by all of that caller's RLS queries.
export function createRequestSupabaseClient(
  config: SupabaseConfig,
  accessToken: string,
  fetcher?: typeof fetch,
): SupabaseClient {
  return createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
      ...(fetcher ? { fetch: fetcher } : {}),
    },
  });
}
