import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { requirePublicSupabaseConfig } from "./config";
import { createResponseCookieAdapter } from "./response-cookies";

// Route handlers must apply the adapter to their final response before return.
export function createResponseClient(request: NextRequest, onResponse?: (restoreCookies: () => void) => void, checkpointPath = "/auth/v1/signup") {
  const { url, publishableKey } = requirePublicSupabaseConfig();
  const adapter = createResponseCookieAdapter(request);
  const supabase = createServerClient(url, publishableKey, {
    cookies: adapter.cookies,
    ...(onResponse ? { global: { fetch: async (input, init) => {
      const response = await globalThis.fetch(input, init);
      const requestUrl = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      // Capture only the requested Auth response, before the SDK handles errors.
      if (requestUrl.origin === new URL(url).origin && requestUrl.pathname === checkpointPath && method === "POST") {
        onResponse(adapter.checkpoint());
      }
      return response;
    } } } : {}),
  });
  return { supabase, applyTo: adapter.applyTo };
}
