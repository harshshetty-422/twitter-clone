import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { app as productionApp } from "../src/app.js";
import { handleApiError } from "../src/middleware/errors.js";

test("profile API uses verified caller and exact RLS-scoped counts", async (t) => {
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const profileId = "11111111-1111-4111-8111-111111111111";
  const seen: { path: string; token: string | null; select: string | null; filter: string | null; method: string; prefer: string | null; direction: string | null }[] = [];
  let mode: "ok" | "zero" | "missing" | "profile-fail" | "count-fail" | "count-missing" | "bad-data" | "followers-fail" | "following-fail" | "followers-missing" | "following-missing" = "ok";
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const headers = new Headers(init?.headers); const token = headers.get("authorization");
    if (url.pathname.endsWith("/user")) {
      if (token === "Bearer invalid.invalid.invalid") return Response.json({ msg: "invalid" }, { status: 401 });
      return Response.json({ id: token === "Bearer incomplete.incomplete.incomplete" ? "no-profile" : "viewer-id", email: "viewer@example.test", email_confirmed_at: "date", is_anonymous: false });
    }
    const filter = url.searchParams.get("id") ?? url.searchParams.get("username") ?? url.searchParams.get("following_id") ?? url.searchParams.get("follower_id");
    seen.push({ path: url.pathname, token, select: url.searchParams.get("select"), filter, method: init?.method ?? "GET", prefer: headers.get("prefer"), direction: url.searchParams.has("following_id") ? "followers" : url.searchParams.has("follower_id") ? "following" : null });
    if (url.pathname.endsWith("/profiles") && url.searchParams.has("id")) return Response.json(token === "Bearer incomplete.incomplete.incomplete" ? [] : [{ id: "viewer-id" }]);
    if (url.pathname.endsWith("/profiles")) {
      if (mode === "profile-fail") return Response.json({ message: "private database error" }, { status: 503 });
      if (mode === "missing") return Response.json([]);
      return Response.json([{ id: mode === "bad-data" ? "invalid" : profileId, username: "other_user", display_name: "Other User", bio: null, avatar_url: null, avatar_public_id: "do-not-expose" }]);
    }
    if (init?.method !== "HEAD") return Response.json([]);
    if (mode === "count-fail") return new Response(null, { status: 503 });
    if (mode === "count-missing") return new Response(null, { status: 200 });
    const followers = url.searchParams.has("following_id");
    if ((mode === "followers-fail" && followers) || (mode === "following-fail" && !followers)) return new Response(null, { status: 503 });
    if ((mode === "followers-missing" && followers) || (mode === "following-missing" && !followers)) return new Response(null, { status: 200 });
    const count = mode === "zero" ? 0 : url.searchParams.has("following_id") ? 3 : 5;
    return new Response(null, { status: 200, headers: { "content-range": `0-0/${count}` } });
  };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api/profiles", createProfilesRouter(auth));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string"); const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });
  const call = (username: string, token = "valid.valid.valid") => fetch(`${origin}/api/profiles/${username}`, { headers: { authorization: `Bearer ${token}` } });
  const response = await call("other_user"); assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { data: { id: profileId, username: "other_user", displayName: "Other User", bio: null, avatarUrl: null, followerCount: 3, followingCount: 5, isFollowing: false } });
  assert.ok(seen.every((entry) => entry.token === "Bearer valid.valid.valid"));
  assert.ok(seen.some((entry) => entry.select === "id,username,display_name,bio,avatar_url" && entry.filter === "eq.other_user"));
  const counts = seen.filter((entry) => entry.path.endsWith("/follows") && entry.method === "HEAD"); assert.equal(counts.length, 2);
  assert.ok(counts.every((entry) => entry.method === "HEAD" && entry.prefer?.includes("count=exact") && entry.filter === `eq.${profileId}`));
  mode = "zero"; assert.deepEqual((await (await call("other_user")).json()).data, { id: profileId, username: "other_user", displayName: "Other User", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false });
  for (const [result, status, code, message] of [
    [await fetch(`${origin}/api/profiles/other_user`), 401, "UNAUTHORIZED", "Authentication required"],
    [await call("other_user", "invalid.invalid.invalid"), 401, "UNAUTHORIZED", "Authentication required"],
    [await call("other_user", "incomplete.incomplete.incomplete"), 403, "FORBIDDEN", "Forbidden"],
    [await call("Bad!Name"), 400, "INVALID_REQUEST", "Invalid request"],
  ] as const) { assert.equal(result.status, status); assert.deepEqual(await result.json(), { error: { code, message } }); }
  mode = "missing"; const missing = await call("other_user"); assert.equal(missing.status, 404); assert.deepEqual(await missing.json(), { error: { code: "NOT_FOUND", message: "Resource not found" } });
  for (const failure of ["profile-fail", "count-fail", "count-missing", "bad-data"] as const) {
    mode = failure; const failed = await call("other_user"); assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } });
  }
  for (const [name, failure] of [
    ["follower count fails while following count succeeds", "followers-fail"],
    ["following count fails while follower count succeeds", "following-fail"],
    ["follower count missing while following count is valid", "followers-missing"],
    ["following count missing while follower count is valid", "following-missing"],
  ] as const) await t.test(name, async () => {
    mode = failure; const start = seen.length; const result = await call("other_user");
    assert.equal(result.status, 503); assert.deepEqual(await result.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } });
    assert.deepEqual(new Set(seen.slice(start).filter((entry) => entry.path.endsWith("/follows")).map((entry) => entry.direction)), new Set(["followers", "following"]));
  });
});

test("unexpected internal exception returns a sanitized 500", async (t) => {
  const badRow = { id: "11111111-1111-4111-8111-111111111111", username: "other_user", get display_name() { throw new Error("private internal detail"); } };
  const supabase = { from: () => ({ select: () => ({ eq: (field: string) => ({ maybeSingle: async () => ({ data: field === "id" ? { id: "viewer" } : badRow, error: null }) }) }) }) } as unknown as SupabaseClient;
  const auth: RequestHandler = (request, _response, next) => { request.auth = { userId: "viewer", emailVerified: true, supabase }; next(); };
  const app = express(); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const response = await fetch(`http://127.0.0.1:${address.port}/api/profiles/other_user`);
  assert.equal(response.status, 500); assert.deepEqual(await response.json(), { error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
});

test("production application registers the profile route before its 404 handler", async (t) => {
  const server = createServer(productionApp).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const response = await fetch(`http://127.0.0.1:${address.port}/api/profiles/other_user`);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});
