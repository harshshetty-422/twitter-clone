import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { onboardingSchema } from "../lib/auth/onboarding";
import { getOnboardingStatus } from "../lib/auth/onboarding-status";
import { POST as login } from "../app/api/auth/login/route";
import { POST } from "../app/api/auth/onboarding/route";

test("onboarding validation matches character and whitespace constraints", () => {
  const accepts = (username: string, displayName: string) => onboardingSchema.safeParse({ username, displayName }).success;
  assert.equal(accepts("user_1", "\u{1F600}".repeat(50)), true);
  for (const value of ["UPPER", "ab", "a".repeat(16), "abc\n", "\u00e9\u00e9\u00e9"]) assert.equal(accepts(value, "name"), false);
  for (const value of ["", " \u0085\u00a0\u3000", "\u{1F600}".repeat(51), "x\0", "\ud800"]) assert.equal(accepts("user", value), false);
  assert.equal(accepts("user", "\ufeff"), true); // Not in the database whitespace set.
  assert.equal(onboardingSchema.safeParse({ username: "user", displayName: "Name", userId: "other" }).success, false);
});

test("verified profile state fails closed and reads only the verified user's profile", async () => {
  let user: unknown = { id: "verified", email: "user@example.test", email_confirmed_at: "date", is_anonymous: false };
  let authError: unknown = null, profileError: unknown = null, profile: unknown = null, lookup = "";
  const client = { auth: { getUser: async () => ({ data: { user }, error: authError }) }, from: () => ({ select: () => ({ eq: (_column: string, value: string) => { lookup = value; return { maybeSingle: async () => ({ data: profile, error: profileError }) }; } }) }) } as unknown as SupabaseClient;
  assert.equal(await getOnboardingStatus(client), "incomplete"); assert.equal(lookup, "verified");
  profile = { id: "verified" }; assert.equal(await getOnboardingStatus(client), "complete");
  profileError = {}; assert.equal(await getOnboardingStatus(client), "unavailable"); profileError = null;
  user = { id: "verified", email: "x", email_confirmed_at: null }; assert.equal(await getOnboardingStatus(client), "unauthenticated");
  user = { id: "verified", email: "x", email_confirmed_at: "date", is_anonymous: true }; assert.equal(await getOnboardingStatus(client), "unauthenticated");
  authError = { status: 503 }; assert.equal(await getOnboardingStatus(client), "unavailable");
  authError = { status: 401 }; assert.equal(await getOnboardingStatus(client), "unauthenticated");
});

test("onboarding route validates origin, authenticates and forwards only profile fields to RPC", async (t) => {
  const names = ["AUTH_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const;
  const old = names.map((name) => process.env[name]); const oldFetch = globalThis.fetch;
  process.env.AUTH_SITE_URL = "https://app.example.test"; process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test"; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  t.after(() => { globalThis.fetch = oldFetch; names.forEach((name, i) => { if (old[i] === undefined) delete process.env[name]; else process.env[name] = old[i]; }); });
  const token = `${Buffer.from('{"alg":"HS256"}').toString("base64url")}.${Buffer.from('{"sub":"user","exp":4102444800}').toString("base64url")}.signature`;
  let mode: "incomplete" | "complete" | "unverified" | "duplicate" | "failure" = "incomplete";
  let rpc = 0;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes("/token?")) return Response.json({ access_token: token, refresh_token: "synthetic-refresh", expires_in: 3600, token_type: "bearer", user: { id: "user", email: "user@example.test", email_confirmed_at: "date" } });
    if (url.includes("/auth/v1/user")) return Response.json({ id: "user", email: "user@example.test", email_confirmed_at: mode === "unverified" ? null : "date" });
    if (url.includes("/rest/v1/profiles")) return mode === "failure" ? Response.json({ message: "failed" }, { status: 503 }) : Response.json(mode === "complete" ? [{ id: "user" }] : []);
    if (url.includes("/rest/v1/rpc/complete_onboarding")) {
      rpc++; assert.deepEqual(JSON.parse(String(init?.body)), { p_username: "valid_user", p_display_name: "Name" });
      assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${token}`);
      return mode === "duplicate" ? Response.json({ code: "23505", message: "duplicate" }, { status: 409 }) : new Response(null, { status: 204 });
    }
    throw new Error("unexpected request");
  };
  const signedIn = await login(new NextRequest("https://app.example.test/api/auth/login", { method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" }, body: JSON.stringify({ email: "user@example.test", password: "password123" }) }));
  const cookie = signedIn.headers.getSetCookie().map((v) => v.split(";")[0]).join("; ");
  const request = (body: unknown, origin = "https://app.example.test", auth = cookie) => new NextRequest("https://app.example.test/api/auth/onboarding", { method: "POST", headers: { origin, cookie: auth, "content-type": "application/json" }, body: JSON.stringify(body) });
  const values = { username: "valid_user", displayName: "Name" };
  assert.equal((await POST(request(values, "https://evil.test"))).status, 403);
  assert.equal((await POST(request({ ...values, userId: "other" }))).status, 400);
  assert.equal((await POST(request(values, undefined, ""))).status, 401);
  mode = "unverified"; assert.equal((await POST(request(values))).status, 401);
  mode = "failure"; assert.equal((await POST(request(values))).status, 503);
  mode = "complete"; assert.equal((await POST(request(values))).status, 200); assert.equal(rpc, 0);
  mode = "duplicate"; const duplicate = await POST(request(values)); assert.equal(duplicate.status, 409); assert.match(duplicate.headers.get("cache-control") ?? "", /no-store/);
  mode = "incomplete"; assert.equal((await POST(request(values))).status, 200); assert.equal(rpc, 2);
});
