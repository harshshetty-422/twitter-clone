import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { handleApiError } from "../src/middleware/errors.js";

test("follow API preserves caller identity and idempotent relationship semantics", async (t) => {
  const caller = "11111111-1111-4111-8111-111111111111";
  const target = "22222222-2222-4222-8222-222222222222";
  let exists = false; let notifications = 0; let failWrite = false; let failRead = false;
  const writes: { method: string; body: unknown; follower: string | null; following: string | null; prefer: string | null; conflict: string | null }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const headers = new Headers(init?.headers); const token = headers.get("authorization");
    if (url.pathname.endsWith("/user")) {
      if (token === "Bearer bad.bad.bad") return Response.json({ message: "invalid" }, { status: 401 });
      return Response.json({ id: caller, email: "test@example.test", email_confirmed_at: "date", is_anonymous: false });
    }
    if (url.pathname.endsWith("/profiles")) {
      if (url.searchParams.has("id")) return Response.json(token === "Bearer incomplete.incomplete.incomplete" ? [] : [{ id: caller }]);
      const username = url.searchParams.get("username");
      if (username === "eq.missing") return Response.json([]);
      const own = username === "eq.owner";
      return Response.json([{ id: own ? caller : target, username: own ? "owner" : "other", display_name: "User", bio: null, avatar_url: null }]);
    }
    const method = init?.method ?? "GET";
    if (method === "POST" || method === "DELETE") {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      writes.push({ method, body, follower: url.searchParams.get("follower_id"), following: url.searchParams.get("following_id"), prefer: headers.get("prefer"), conflict: url.searchParams.get("on_conflict") });
      if (failWrite) return Response.json({ message: "private database detail" }, { status: 500 });
      if (method === "POST") { if (!exists) { exists = true; notifications++; } }
      else if (exists) { exists = false; notifications--; }
      return new Response(null, { status: 201 });
    }
    if (failRead) return Response.json({ message: "private database detail" }, { status: 500 });
    if (method === "HEAD") {
      const count = url.searchParams.has("following_id") && exists ? 1 : 0;
      return new Response(null, { status: 200, headers: { "content-range": `0-0/${count}` } });
    }
    assert.equal(url.searchParams.get("follower_id"), `eq.${caller}`);
    assert.equal(url.searchParams.get("following_id"), `eq.${target}`);
    return Response.json(exists ? [{ follower_id: caller }] : []);
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });
  const call = (method: string, username = "other", token: string | null = "valid.valid.valid", body?: object) => fetch(`${origin}/api/profiles/${username}${method === "GET" ? "" : "/follow"}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal((await call("PUT", "other", undefined, { follower_id: target })).status, 400);
  const first = await call("PUT");
  assert.equal(first.status, 200); assert.equal(first.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await first.json()).data, { id: target, username: "other", displayName: "User", bio: null, avatarUrl: null, followerCount: 1, followingCount: 0, isFollowing: true });
  assert.deepEqual(writes[0].body, { follower_id: caller, following_id: target });
  assert.equal(writes[0].conflict, "follower_id,following_id"); assert.match(writes[0].prefer ?? "", /resolution=ignore-duplicates/);
  const concurrent = await Promise.all([call("PUT"), call("PUT")]);
  assert.deepEqual(concurrent.map((response) => response.status), [200, 200]); assert.equal(notifications, 1);
  assert.equal((await (await call("GET")).json()).data.isFollowing, true);
  const removed = await call("DELETE"); assert.equal(removed.status, 200); assert.equal((await removed.json()).data.followerCount, 0); assert.equal(notifications, 0);
  assert.equal(writes.at(-1)?.follower, `eq.${caller}`); assert.equal(writes.at(-1)?.following, `eq.${target}`);
  assert.equal((await call("DELETE")).status, 200);
  assert.equal((await (await call("GET", "owner")).json()).data.isFollowing, false);
  for (const [method, username, token, status] of [["PUT", "owner", "valid.valid.valid", 400], ["DELETE", "owner", "valid.valid.valid", 400], ["PUT", "Bad!", "valid.valid.valid", 400], ["PUT", "missing", "valid.valid.valid", 404], ["PUT", "other", null, 401], ["PUT", "other", "bad.bad.bad", 401], ["PUT", "other", "incomplete.incomplete.incomplete", 403]] as const) assert.equal((await call(method, username, token)).status, status);
  failWrite = true; const failed = await call("PUT"); assert.equal(failed.status, 503); assert.deepEqual(await failed.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } });
  failWrite = false; failRead = true; const partial = await call("PUT"); assert.equal(partial.status, 503); assert.equal(exists, true); assert.equal(notifications, 1);
  failRead = false; assert.equal((await call("PUT")).status, 200); assert.equal(notifications, 1);
});
