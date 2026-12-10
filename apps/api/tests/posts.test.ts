import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createPostsRouter } from "../src/routes/posts.js";
import { handleApiError } from "../src/middleware/errors.js";

test("post creation validates, authenticates and resolves idempotent writes", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111";
  const postId = "22222222-2222-4222-8222-222222222222";
  const key = "33333333-3333-4333-8333-333333333333";
  let stored: { id: string; user_id: string; content: string; created_at: string } | undefined;
  let failure = ""; let writes = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const headers = new Headers(init?.headers);
    if (url.pathname.endsWith("/rpc/post_like_summaries")) return Response.json([{ post_id: postId, like_count: 0, is_liked: false }]);
    if (url.pathname.endsWith("/rpc/post_reply_counts")) return Response.json([{ post_id: postId, reply_count: 0 }]);
    if (url.pathname.endsWith("/user")) {
      if (headers.get("authorization")?.includes("invalid")) return Response.json({}, { status: 401 });
      return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "date", is_anonymous: false });
    }
    if (url.pathname.endsWith("/profiles")) {
      if (failure === "onboarding") return Response.json([]);
      if (failure === "author" && url.searchParams.get("select") !== "id") return Response.json({ message: "private" }, { status: 500 });
      return Response.json([{ id: user, username: "test_user", display_name: "Test", avatar_url: null, avatar_public_id: "secret" }]);
    }
    assert.equal(url.pathname.endsWith("/posts"), true);
    if (init?.method === "POST") {
      writes++;
      assert.equal(url.searchParams.get("on_conflict"), "user_id,idempotency_key");
      assert.match(headers.get("prefer") ?? "", /resolution=ignore-duplicates/);
      const values = JSON.parse(String(init.body));
      assert.equal(values.user_id, user); assert.equal(values.idempotency_key, key);
      if (failure === "insert") return Response.json({ message: "private", code: "23505" }, { status: 409 });
      if (stored) return Response.json([]);
      stored = { id: postId, user_id: user, content: values.content, created_at: "2026-01-01T00:00:00Z" };
      return Response.json([stored]);
    }
    assert.equal(url.searchParams.get("user_id"), `eq.${user}`);
    assert.equal(url.searchParams.get("idempotency_key"), `eq.${key}`);
    if (failure === "lookup") return Response.json({ message: "private" }, { status: 500 });
    return Response.json(stored ? [stored] : []);
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/posts", createPostsRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const call = (body: unknown, token = "valid.valid.valid", idempotencyKey = key) => fetch(`http://127.0.0.1:${address.port}/api/posts`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}) }, body: JSON.stringify(body) });
  assert.equal((await call({ content: "hello" }, "")).status, 401);
  assert.equal((await call({ content: "hello" }, "invalid.invalid.invalid")).status, 401);
  failure = "onboarding"; assert.equal((await call({ content: "hello" })).status, 403); failure = "";
  for (const body of [{}, { content: " " }, { content: "\u00a0\u2003" }, { content: "a".repeat(281) }, { content: "\ud800" }, { content: "a", userId: user }]) assert.equal((await call(body)).status, 400);
  assert.equal((await call({ content: "hello" }, "valid.valid.valid", "bad")).status, 400);
  assert.equal((await call({ content: "hello" }, "valid.valid.valid", "")).status, 400);
  assert.equal(writes, 0);
  const created = await call({ content: "😀".repeat(280) }); assert.equal(created.status, 201);
  const expected = { data: { id: postId, content: "😀".repeat(280), createdAt: "2026-01-01T00:00:00Z", likeCount: 0, isLiked: false, replyCount: 0, author: { id: user, username: "test_user", displayName: "Test", avatarUrl: null } } };
  assert.deepEqual(await created.json(), expected);
  const replay = await call({ content: "😀".repeat(280) }); assert.equal(replay.status, 201); assert.deepEqual(await replay.json(), expected);
  const conflict = await call({ content: "different" }); assert.equal(conflict.status, 409);
  for (const mode of ["insert", "lookup", "author"]) {
    failure = mode; const response = await call({ content: "😀".repeat(280) }); assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } });
  }
});
