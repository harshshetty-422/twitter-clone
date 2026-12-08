import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getProtectedPageAccess } from "../lib/auth/guards";
import { POST as login } from "../app/api/auth/login/route";
import { POST as logout } from "../app/api/auth/logout/route";

test("login and logout enforce origin, verification, cookie cleanup and safe failures", async (t) => {
  const names = ["AUTH_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const;
  const previous = names.map((name) => process.env[name]);
  const originalFetch = globalThis.fetch;
  process.env.AUTH_SITE_URL = "https://app.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  t.after(() => { globalThis.fetch = originalFetch; names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i]; }); });
  let mode: "ok" | "invalid" | "unverified" | "service" | "logout" | "logout-error" = "ok";
  let calls = 0;
  const token = `${Buffer.from('{"alg":"HS256"}').toString("base64url")}.${Buffer.from('{"sub":"test","exp":4102444800}').toString("base64url")}.signature`;
  globalThis.fetch = async () => {
    calls++;
    if (mode === "invalid") return Response.json({ msg: "bad credentials" }, { status: 400 });
    if (mode === "service" || mode === "logout-error") return Response.json({ msg: "service failed" }, { status: 503 });
    if (mode === "logout") return new Response(null, { status: 204 });
    return Response.json({ access_token: token, refresh_token: "synthetic-refresh", expires_in: 3600, token_type: "bearer", user: { id: "user", email_confirmed_at: mode === "unverified" ? null : "2026-01-01T00:00:00Z" } });
  };
  const request = (body: string, origin = "https://app.example.test") => new NextRequest("https://app.example.test/api/auth/login", { method: "POST", headers: { origin, "content-type": "application/json" }, body });
  const valid = JSON.stringify({ email: "person@example.test", password: "password123" });
  assert.equal((await login(request(valid, "https://evil.test"))).status, 403);
  assert.equal((await login(request("{"))).status, 400);
  assert.equal((await login(request(JSON.stringify({ email: "x".repeat(5000), password: "x" })))).status, 400);
  assert.equal((await login(request(JSON.stringify({ email: "person@example.test", password: "password123", next: "https://evil.test" })))).status, 400);
  assert.equal(calls, 0);
  mode = "invalid"; const invalid = await login(request(valid));
  assert.equal(invalid.status, 401);
  mode = "service"; const service = await login(request(valid));
  assert.equal(service.status, 503);
  assert.deepEqual(await invalid.json(), await service.json());
  mode = "unverified"; const unverified = await login(request(valid));
  assert.equal(unverified.status, 401); assert.equal(unverified.headers.getSetCookie().length, 0);
  mode = "ok"; const success = await login(request(valid));
  assert.equal(success.status, 200); assert.match(success.headers.get("cache-control") ?? "", /no-store/);
  assert.ok(success.headers.getSetCookie().some((value) => value.includes("auth-token")));
  assert.equal((await success.text()).includes(token), false);
  const cookie = success.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const logoutRequest = (origin: string) => new NextRequest("https://app.example.test/api/auth/logout", { method: "POST", headers: { origin, cookie } });
  const before = calls;
  assert.equal((await logout(logoutRequest("https://evil.test"))).status, 403); assert.equal(calls, before);
  assert.equal((await logout(new NextRequest("https://app.example.test/api/auth/logout", { method: "POST", headers: { cookie } }))).status, 403); assert.equal(calls, before);
  mode = "logout"; const signedOut = await logout(logoutRequest("https://app.example.test"));
  assert.equal(signedOut.status, 200); assert.match(signedOut.headers.get("cache-control") ?? "", /no-store/);
  assert.ok(signedOut.headers.getSetCookie().some((value) => /max-age=0/i.test(value)));
  // Apply the response's cookie deletions as a browser would, then check the
  // same server-side guard used by the protected homepage.
  const jar = new Map(cookie.split("; ").map((entry) => { const index = entry.indexOf("="); return [entry.slice(0, index), entry.slice(index + 1)]; }));
  for (const header of signedOut.headers.getSetCookie()) {
    const first = header.split(";")[0] ?? ""; const index = first.indexOf("=");
    if (/max-age=0/i.test(header)) jar.delete(first.slice(0, index));
    else jar.set(first.slice(0, index), first.slice(index + 1));
  }
  const client = createServerClient("https://project.example.test", "sb_publishable_test", { cookies: { getAll: () => Array.from(jar, ([name, value]) => ({ name, value })), setAll: () => { throw new Error("Unexpected cookie write"); } } });
  assert.equal(await getProtectedPageAccess(async () => client), "login");
  mode = "logout-error"; const failedLogout = await logout(logoutRequest("https://app.example.test"));
  assert.equal(failedLogout.status, 503);
  assert.ok(failedLogout.headers.getSetCookie().some((value) => /max-age=0/i.test(value)));
});
