import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseConfig } from "./config";

// Collect all writes before constructing the response, so subsequent writes
// cannot discard earlier cookies or the SDK's first-write cache headers.
export function createSessionCookieAdapter(request: NextRequest) {
  const pendingCookies: Parameters<NonNullable<CookieMethodsServer["setAll"]>>[0] = [];
  const pendingHeaders = new Headers({ "Cache-Control": "private, no-store" });

  const cookies: CookieMethodsServer = {
    getAll: () => request.cookies.getAll(),
    setAll(cookiesToSet, headers) {
      for (const cookie of cookiesToSet) {
        request.cookies.set(cookie.name, cookie.value);
        pendingCookies.push(cookie);
      }
      for (const [name, value] of Object.entries(headers)) {
        pendingHeaders.set(name, value);
      }
    },
  };

  return {
    cookies,
    response() {
      const response = NextResponse.next({ request });
      for (const { name, value, options } of pendingCookies) {
        response.cookies.set(name, value, options);
      }
      pendingHeaders.forEach((value, name) => response.headers.set(name, value));
      // Do not permit an upstream header to make an auth response cacheable.
      const cacheDirectives = (response.headers.get("cache-control") ?? "")
        .toLowerCase().split(",").map((directive) => directive.trim());
      if (!cacheDirectives.includes("private") || !cacheDirectives.includes("no-store")) {
        response.headers.set("Cache-Control", "private, no-store");
      }
      return response;
    },
  };
}

export async function updateSession(request: NextRequest) {
  const adapter = createSessionCookieAdapter(request);
  const config = getPublicSupabaseConfig();

  if (config) {
    const supabase = createServerClient(config.url, config.publishableKey, {
      cookies: adapter.cookies,
    });

    try {
      // Refresh only. Authorization must happen at the data-access boundary.
      await supabase.auth.getClaims();
    } catch {
      // Public routes remain available; callers must not treat this as authorization.
    }
  }

  return adapter.response();
}
