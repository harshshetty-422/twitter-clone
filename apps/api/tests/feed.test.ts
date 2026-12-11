import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { handleApiError } from "../src/middleware/errors.js";
import { createFeedRouter } from "../src/routes/feed.js";

test("feed authenticates, validates, maps and paginates caller-scoped RPC results", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111";
  const timestamp = "2026-01-01T12:00:00.123456+00:00";
  const rows = Array.from({ length: 21 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(100-i).padStart(12,"0")}`, content: `post ${i}`, created_at: timestamp, author_id: user, author_username: "alice", author_display_name: "Alice", author_avatar_url: null }));
  let mode = "page"; let rpcCalls = 0; let rpcBody: unknown;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "a@example.invalid", email_confirmed_at: mode === "unverified" ? null : "date", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json(mode === "onboarding" ? [] : [{ id: user }]);
    if (url.pathname.endsWith("/rpc/post_like_summaries")) return Response.json(JSON.parse(String(init?.body)).p_post_ids.map((id: string) => ({ post_id: id, like_count: 0, is_liked: false })));
    if (url.pathname.endsWith("/rpc/post_reply_counts")) return Response.json(JSON.parse(String(init?.body)).p_post_ids.map((id: string) => ({ post_id: id, reply_count: 0 })));
    if (url.pathname.endsWith("/rpc/post_image_summaries")) return Response.json(mode === "image" ? [{ post_id: rows[0]!.id, image_url: "https://res.cloudinary.com/example/image.png", image_alt_text: "photo" }] : []);
    assert.equal(url.pathname, "/rest/v1/rpc/home_feed");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer valid.valid.valid");
    rpcCalls++; rpcBody = JSON.parse(String(init?.body));
    if (mode === "failure") return Response.json({ message: "sensitive database details" }, { status: 500 });
    return Response.json(mode === "empty" ? [] : mode === "second" ? [rows[20]] : mode === "invalid-row" ? [{}] : mode === "too-many" ? [...rows, rows[0]] : rows);
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api/feed", createFeedRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const call = (path = "/api/feed", authenticated = true) => fetch(`http://127.0.0.1:${address.port}${path}`, { headers: authenticated ? { authorization: "Bearer valid.valid.valid" } : {} });
  assert.equal((await call("/api/feed", false)).status, 401);
  for (const state of ["onboarding", "unverified"]) { mode = state; assert.equal((await call()).status, 403); }
  assert.equal(rpcCalls, 0);
  mode = "page";
  for (const query of ["?cursor=invalid", "?cursor=a&cursor=b", "?limit=1", "?cursor=", `?cursor=${Buffer.from(JSON.stringify({ createdAt: timestamp })).toString("base64url")}`]) assert.equal((await call(`/api/feed${query}`)).status, 400);
  assert.equal(rpcCalls, 0);
  for (const time of ["2025-02-29T12:00:00Z", "2026-04-31T12:00:00Z", "2026-01-01T24:00:00Z", "2026-01-01T12:00:00+16:00", "0000-01-01T00:00:00Z"]) {
    const cursor = Buffer.from(JSON.stringify({ createdAt: time, id: rows[0]!.id })).toString("base64url");
    const response = await call(`/api/feed?cursor=${cursor}`);
    assert.equal(response.status, 400); assert.deepEqual(await response.json(), { error: { code: "INVALID_REQUEST", message: "Invalid request" } });
  }
  assert.equal(rpcCalls, 0);
  const first = await call(); assert.equal(first.status, 200); assert.equal(first.headers.get("cache-control"), "private, no-store");
  const body = await first.json(); assert.equal(body.data.items.length, 20);
  assert.deepEqual(body.data.items[0], { id: rows[0]!.id, content: "post 0", createdAt: timestamp, likeCount: 0, isLiked: false, replyCount: 0, author: { id: user, username: "alice", displayName: "Alice", avatarUrl: null } });
  assert.deepEqual(rpcBody, { p_created_at: null, p_id: null });
  mode = "image"; const withImage = await (await call()).json(); assert.deepEqual(withImage.data.items[0].image, { url: "https://res.cloudinary.com/example/image.png", altText: "photo" }); mode = "page";
  const cursor = body.data.nextCursor; assert.deepEqual(JSON.parse(Buffer.from(cursor,"base64url").toString()), { createdAt: timestamp, id: rows[19]!.id });
  mode = "second"; const second = await (await call(`/api/feed?cursor=${cursor}`)).json();
  assert.equal(second.data.items[0].id, rows[20]!.id); assert.equal(second.data.nextCursor, null);
  assert.deepEqual(rpcBody, { p_created_at: timestamp, p_id: rows[19]!.id });
  for (const time of ["2024-02-29T23:59:59.123456Z", "2026-01-01T00:00:00.000001+05:30", "2026-01-01T00:00:00-12:45"]) {
    const encoded = Buffer.from(JSON.stringify({ createdAt: time, id: rows[19]!.id })).toString("base64url");
    assert.equal((await call(`/api/feed?cursor=${encoded}`)).status, 200);
    assert.deepEqual(rpcBody, { p_created_at: time, p_id: rows[19]!.id });
  }
  mode = "empty"; assert.deepEqual((await (await call()).json()).data, { items: [], nextCursor: null });
  for (const state of ["failure", "invalid-row", "too-many"]) { mode = state; const response = await call(); assert.equal(response.status, 503); assert.deepEqual(await response.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } }); }
});
