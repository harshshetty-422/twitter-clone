import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { handleApiError } from "../src/middleware/errors.js";

test("profile update API", async (t) => {
  const id = "11111111-1111-4111-8111-111111111111";
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  let row = { id, username: "original", display_name: "Original", bio: "old bio", avatar_url: null as string | null };
  let mode: "ok" | "conflict" | "update-error" | "no-row" | "followers-error" | "following-error" | "bad-row" = "ok";
  let updates = 0; let lastFilter: string | null = null; let lastValues: unknown; let lastToken: string | null = null;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const token = new Headers(init?.headers).get("authorization");
    if (url.pathname.endsWith("/user")) {
      if (token === "Bearer bad.bad.bad") return Response.json({ msg: "invalid" }, { status: 401 });
      return Response.json({ id, email: "viewer@example.test", email_confirmed_at: "date", is_anonymous: false });
    }
    if (url.pathname.endsWith("/profiles") && init?.method !== "PATCH") return Response.json(token === "Bearer incomplete.incomplete.incomplete" ? [] : [{ id }]);
    if (url.pathname.endsWith("/profiles")) {
      updates++; lastFilter = url.searchParams.get("id"); lastToken = token; lastValues = JSON.parse(String(init?.body));
      if (mode === "conflict") return Response.json({ code: "23505", message: "private constraint" }, { status: 409 });
      if ((lastValues as { username?: string }).username === "race_name" && row.username === "race_name") return Response.json({ code: "23505", message: "private constraint" }, { status: 409 });
      if (mode === "update-error") return Response.json({ code: "DB_DOWN", message: "private database detail" }, { status: 400 });
      if (mode === "no-row") return Response.json([]);
      row = { ...row, ...(lastValues as object) };
      if (mode === "bad-row") return Response.json([{ ...row, id: "invalid" }]);
      return Response.json([row]);
    }
    const followers = url.searchParams.has("following_id");
    if ((mode === "followers-error" && followers) || (mode === "following-error" && !followers)) return new Response(null, { status: 400 });
    return new Response(null, { status: 200, headers: { "content-range": "0-0/0" } });
  };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string"); const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });
  const patch = (body: unknown, token: string | null = "valid.valid.valid") => fetch(`${origin}/api/profiles/me`, { method: "PATCH", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const invalid = async (body: unknown) => { const result = await patch(body); assert.equal(result.status, 400); assert.deepEqual(await result.json(), { error: { code: "VALIDATION_ERROR", message: "Validation failed" } }); };
  await t.test("successful display-name update preserves omitted fields", async () => { const res = await patch({ displayName: "New Name" }); assert.equal(res.status, 200); const body = await res.json(); assert.equal(body.data.displayName, "New Name"); assert.equal(body.data.username, "original"); assert.equal(body.data.bio, "old bio"); assert.deepEqual(lastValues, { display_name: "New Name" }); });
  await t.test("successful username update", async () => { const res = await patch({ username: "new_name" }); assert.equal(res.status, 200); assert.equal((await res.json()).data.username, "new_name"); });
  await t.test("successful bio update", async () => { const res = await patch({ bio: "New bio" }); assert.equal(res.status, 200); assert.equal((await res.json()).data.bio, "New bio"); });
  await t.test("multiple fields update with verified caller identity", async () => { const res = await patch({ username: "multi", displayName: "Multi", bio: "Bio" }); assert.equal(res.status, 200); assert.deepEqual(lastValues, { username: "multi", display_name: "Multi", bio: "Bio" }); assert.equal(lastFilter, `eq.${id}`); assert.equal(lastToken, "Bearer valid.valid.valid"); });
  await t.test("empty and Unicode whitespace bio normalize to null", async () => { for (const bio of ["", "\u0085\u00a0\u2003"]) { const res = await patch({ bio }); assert.equal(res.status, 200); assert.equal((await res.json()).data.bio, null); } });
  await t.test("explicit null bio", async () => { const res = await patch({ bio: null }); assert.equal(res.status, 200); assert.equal((await res.json()).data.bio, null); });
  await t.test("Unicode code-point boundaries", async () => { assert.equal((await patch({ displayName: "😀".repeat(50), bio: "😀".repeat(160) })).status, 200); await invalid({ displayName: "😀".repeat(51) }); await invalid({ bio: "😀".repeat(161) }); await invalid({ bio: "\ud800" }); });
  await t.test("invalid username and display name", async () => { for (const body of [{ username: "AB" }, { username: "a".repeat(16) }, { displayName: "\u00a0\u2003" }, { displayName: "" }, { displayName: 5 }, { bio: 42 }]) await invalid(body); });
  await t.test("reject empty request", async () => { await invalid({}); });
  await t.test("reject unknown and protected fields", async () => { for (const key of ["id", "avatar_url", "avatar_public_id", "created_at", "updated_at", "unknown"]) await invalid({ displayName: "Valid", [key]: "attacker" }); });
  await t.test("unauthenticated requests are rejected", async () => { assert.equal((await patch({ bio: "x" }, null)).status, 401); assert.equal((await patch({ bio: "x" }, "bad.bad.bad")).status, 401); });
  await t.test("incomplete onboarding is rejected", async () => { assert.equal((await patch({ bio: "x" }, "incomplete.incomplete.incomplete")).status, 403); });
  await t.test("username conflict is sanitized", async () => { mode = "conflict"; const res = await patch({ username: "taken" }); assert.equal(res.status, 409); assert.deepEqual(await res.json(), { error: { code: "CONFLICT", message: "Resource conflict" } }); mode = "ok"; });
  await t.test("concurrent username uniqueness conflict is sanitized", async () => { const responses = await Promise.all([patch({ username: "race_name" }), patch({ username: "race_name" })]); assert.deepEqual(responses.map((res) => res.status).sort(), [200, 409]); assert.deepEqual(await responses.find((res) => res.status === 409)!.json(), { error: { code: "CONFLICT", message: "Resource conflict" } }); });
  await t.test("zero-row update returns not found", async () => { mode = "no-row"; const res = await patch({ bio: "x" }); assert.equal(res.status, 404); mode = "ok"; });
  await t.test("database update failure is sanitized", async () => { mode = "update-error"; const res = await patch({ bio: "x" }); assert.equal(res.status, 503); assert.deepEqual(await res.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } }); mode = "ok"; });
  await t.test("invalid returned profile after successful update warns of partial success", async () => { mode = "bad-row"; const res = await patch({ bio: "saved" }); assert.equal(res.status, 503); assert.equal(row.bio, "saved"); assert.deepEqual(await res.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "The update may have succeeded, but the profile could not be refreshed." } }); mode = "ok"; });
  for (const [name, failure] of [["follower count fails after successful update", "followers-error"], ["following count fails after successful update", "following-error"]] as const) await t.test(name, async () => { mode = failure; const before = updates; const res = await patch({ bio: failure }); assert.equal(res.status, 503); assert.equal(updates, before + 1); assert.equal(row.bio, failure); assert.deepEqual(await res.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "The update may have succeeded, but the profile could not be refreshed." } }); mode = "ok"; });
});

test("unexpected internal profile update exception is sanitized", async (t) => {
  const supabase = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "viewer" }, error: null }) }) }), update: () => { throw new Error("private internal detail"); } }) } as unknown as SupabaseClient;
  const auth: RequestHandler = (request, _response, next) => { request.auth = { userId: "viewer", emailVerified: true, supabase }; next(); };
  const app = express(); app.use(express.json()); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const response = await fetch(`http://127.0.0.1:${address.port}/api/profiles/me`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ bio: "x" }) });
  assert.equal(response.status, 500); assert.deepEqual(await response.json(), { error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
});
