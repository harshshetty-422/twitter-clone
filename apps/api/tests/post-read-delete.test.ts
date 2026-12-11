import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createPostsRouter } from "../src/routes/posts.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { handleApiError } from "../src/middleware/errors.js";

test("profile post pagination and owner deletion", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111";
  const id = "22222222-2222-4222-8222-222222222222";
  const timestamp = "2026-01-01T12:00:00.123456+00:00";
  let mode = "page"; let seenUrl: URL | undefined;
  const rows = Array.from({ length: 21 }, (_, index) => ({ id: `00000000-0000-4000-8000-${String(100 - index).padStart(12, "0")}`, content: `post ${index}`, created_at: timestamp }));
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "date", is_anonymous: false });
    if (url.pathname.endsWith("/rpc/post_like_summaries")) return Response.json(JSON.parse(String(init?.body)).p_post_ids.map((id: string) => ({ post_id: id, like_count: 0, is_liked: false })));
    if (url.pathname.endsWith("/rpc/post_reply_counts")) return Response.json(JSON.parse(String(init?.body)).p_post_ids.map((id: string) => ({ post_id: id, reply_count: 0 })));
    if (url.pathname.endsWith("/profiles")) {
      if (url.searchParams.get("select") === "id") return Response.json(mode === "onboarding" ? [] : [{ id: user }]);
      if (mode === "profile-error") return Response.json({ message: "private" }, { status: 500 });
      if (mode === "missing-profile") return Response.json([]);
      return Response.json([{ id: user, username: "alice", display_name: "Alice", bio: null, avatar_url: null }]);
    }
    seenUrl = url;
    if (mode === "database-error") return Response.json({ message: "private" }, { status: 500 });
    if (init?.method === "DELETE") {
      assert.equal(url.searchParams.get("id"), `eq.${id}`);
      assert.equal(url.searchParams.get("user_id"), `eq.${user}`);
      return Response.json(mode === "deleted" ? [{ id }] : []);
    }
    assert.equal(url.searchParams.get("user_id"), `eq.${user}`);
    assert.equal(url.searchParams.get("order"), "created_at.desc,id.desc");
    assert.equal(url.searchParams.get("limit"), "21");
    return Response.json(mode === "image" ? [{ ...rows[0], image_url: "https://res.cloudinary.com/example/image.png", image_alt_text: "photo" }] : mode === "page" ? rows : mode === "second" ? [rows[20]] : []);
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api/posts", createPostsRouter(auth)); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const base = `http://127.0.0.1:${address.port}`;
  const call = (path: string, method = "GET", authenticated = true) => fetch(base + path, { method, headers: authenticated ? { authorization: "Bearer valid.valid.valid" } : {} });
  assert.equal((await call("/api/profiles/alice/posts", "GET", false)).status, 401);
  assert.equal((await call(`/api/posts/${id}`, "DELETE", false)).status, 401);
  mode = "onboarding"; assert.equal((await call("/api/profiles/alice/posts")).status, 403); assert.equal((await call(`/api/posts/${id}`, "DELETE")).status, 403);
  mode = "page";
  for (const path of ["/api/profiles/Bad!/posts", "/api/profiles/alice/posts?cursor=invalid", "/api/profiles/alice/posts?cursor=a&cursor=b", "/api/profiles/alice/posts?limit=999"]) assert.equal((await call(path)).status, 400);
  for (const time of ["2025-02-29T12:00:00Z", "2026-04-31T12:00:00Z", "2026-01-01T00:00:00+16:00"]) {
    const cursor = Buffer.from(JSON.stringify({ createdAt: time, id })).toString("base64url");
    const response = await call(`/api/profiles/alice/posts?cursor=${cursor}`);
    assert.equal(response.status, 400); assert.deepEqual(await response.json(), { error: { code: "INVALID_REQUEST", message: "Invalid request" } });
  }
  assert.equal((await call("/api/posts/not-a-uuid", "DELETE")).status, 400);
  const first = await call("/api/profiles/alice/posts"); assert.equal(first.status, 200);
  const firstBody = await first.json(); assert.equal(firstBody.data.items.length, 20);
  assert.deepEqual(firstBody.data.items[0], { id: rows[0]!.id, content: "post 0", createdAt: timestamp, likeCount: 0, isLiked: false, replyCount: 0, author: { id: user, username: "alice", displayName: "Alice", avatarUrl: null } });
  mode = "image"; const withImage = await (await call("/api/profiles/alice/posts")).json(); assert.deepEqual(withImage.data.items[0].image, { url: "https://res.cloudinary.com/example/image.png", altText: "photo" }); mode = "page";
  const cursor = firstBody.data.nextCursor; assert.ok(cursor);
  mode = "second"; const second = await call(`/api/profiles/alice/posts?cursor=${cursor}`); const secondBody = await second.json();
  assert.equal(second.status, 200); assert.equal(secondBody.data.items[0].id, rows[20]!.id); assert.equal(secondBody.data.nextCursor, null);
  assert.equal(seenUrl?.searchParams.get("or"), `(created_at.lt.${timestamp},and(created_at.eq.${timestamp},id.lt.${rows[19]!.id}))`);
  mode = "empty"; assert.deepEqual((await (await call("/api/profiles/alice/posts")).json()).data, { items: [], nextCursor: null });
  mode = "missing-profile"; assert.equal((await call("/api/profiles/alice/posts")).status, 404);
  for (const failure of ["profile-error", "database-error"]) { mode = failure; const response = await call("/api/profiles/alice/posts"); assert.equal(response.status, 503); assert.deepEqual(await response.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } }); }
  mode = "deleted"; assert.equal((await call(`/api/posts/${id}`, "DELETE")).status, 204);
  mode = "not-owned"; const denied = await call(`/api/posts/${id}`, "DELETE"); assert.equal(denied.status, 404); const body = await denied.json();
  mode = "missing"; const missing = await call(`/api/posts/${id}`, "DELETE"); assert.equal(missing.status, 404); assert.deepEqual(await missing.json(), body);
  mode = "database-error"; const failed = await call(`/api/posts/${id}`, "DELETE"); assert.equal(failed.status, 503); assert.deepEqual(await failed.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } });
});
