import { serializeCookieHeader, type CookieMethodsServer } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

// Create one adapter per request and apply it to the final response exactly once.
export function createResponseCookieAdapter(request: NextRequest) {
  const current = new Map(request.cookies.getAll().map(({ name, value }) => [name, value]));
  const pending: Parameters<NonNullable<CookieMethodsServer["setAll"]>>[0] = [];
  const headers = new Headers();
  let applied = false;

  const cookies: CookieMethodsServer = {
    getAll: () => Array.from(current, ([name, value]) => ({ name, value })),
    setAll(writes, cacheHeaders) {
      if (applied) throw new Error("Authentication response has already been finalized.");
      for (const cookie of writes) {
        if (cookie.options.maxAge === 0 || (cookie.options.expires && cookie.options.expires.getTime() <= Date.now())) {
          current.delete(cookie.name);
        } else {
          current.set(cookie.name, cookie.value);
        }
        pending.push(cookie);
      }
      for (const [name, value] of Object.entries(cacheHeaders)) headers.set(name, value);
    },
  };

  return {
    cookies,
    checkpoint() {
      if (applied) throw new Error("Authentication response has already been finalized.");
      const savedCookies = [...pending];
      const savedCurrent = new Map(current);
      const savedHeaders = new Headers(headers);
      return () => {
        if (applied) throw new Error("Authentication response has already been finalized.");
        pending.splice(0, pending.length, ...savedCookies);
        current.clear();
        savedCurrent.forEach((value, name) => current.set(name, value));
        for (const name of Array.from(headers.keys())) headers.delete(name);
        savedHeaders.forEach((value, name) => headers.set(name, value));
      };
    },
    applyTo(response: NextResponse): NextResponse {
      if (applied) throw new Error("Authentication response has already been finalized.");
      for (const { name, value, options } of pending) {
        response.headers.append("Set-Cookie", serializeCookieHeader(name, value, options));
      }
      headers.forEach((value, name) => response.headers.set(name, value));
      const directives = (response.headers.get("cache-control") ?? "").toLowerCase()
        .split(",").map((value) => value.trim());
      if (!directives.includes("private") || !directives.includes("no-store")) {
        response.headers.set("Cache-Control", "private, no-store");
      }
      applied = true;
      return response;
    },
  };
}
