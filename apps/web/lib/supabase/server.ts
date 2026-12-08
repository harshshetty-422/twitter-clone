import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requirePublicSupabaseConfig } from "./config";

// Request-scoped and read-only: response cookie writes need a no-store
// response and are handled by Proxy. Future auth actions need their own adapter.
export async function createClient() {
  const { url, publishableKey } = requirePublicSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: () => {
        throw new Error("Session cookie writes require a no-store response.");
      },
    },
  });
}
