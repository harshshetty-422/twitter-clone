import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { handleApiError } from "../src/middleware/errors.js";
import { createPostsRouter } from "../src/routes/posts.js";

test("like endpoints use the verified caller, idempotent writes and authoritative summaries", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111", id = "22222222-2222-4222-8222-222222222222";
  let liked = false, mode = "ok", writes = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "date", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json(mode === "onboarding" ? [] : [{ id: user }]);
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer valid.valid.valid");
    if (url.pathname.endsWith("/posts")) return Response.json(mode === "missing" ? [] : [{ id }]);
    if (url.pathname.endsWith("/rpc/post_like_summaries")) {
      if (mode === "summary-error") return Response.json({ message: "private" }, { status: 500 });
      assert.deepEqual(JSON.parse(String(init?.body)), { p_post_ids: [id] });
      return Response.json([{ post_id: id, like_count: liked ? 3 : 2, is_liked: liked }]);
    }
    assert.ok(url.pathname.endsWith("/likes")); writes++;
    if (mode === "write-error") return Response.json({ message: "private" }, { status: 500 });
    if (init?.method === "POST") { assert.equal(url.searchParams.get("on_conflict"), "user_id,post_id"); assert.match(new Headers(init.headers).get("prefer") ?? "", /ignore-duplicates/); assert.deepEqual(JSON.parse(String(init.body)), { user_id: user, post_id: id }); liked = true; }
    else { assert.equal(url.searchParams.get("user_id"), `eq.${user}`); assert.equal(url.searchParams.get("post_id"), `eq.${id}`); liked = false; }
    return new Response(null, { status: 204 });
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/posts", createPostsRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0,"127.0.0.1"); await once(server,"listening"); const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server,"close"); });
  const call = (method: string, path = id, authenticated = true) => fetch(`http://127.0.0.1:${address.port}/api/posts/${path}/like`, { method, headers: authenticated ? { authorization: "Bearer valid.valid.valid" } : {} });
  assert.equal((await call("PUT", id, false)).status, 401); mode = "onboarding"; assert.equal((await call("PUT")).status, 403); mode = "ok";
  assert.equal((await call("PUT", "bad")).status, 400); mode = "missing"; assert.equal((await call("PUT")).status, 404); mode = "ok"; assert.equal(writes, 0);
  for (const method of ["PUT", "PUT", "DELETE", "DELETE"]) { const result = await call(method); assert.equal(result.status, 200); assert.deepEqual((await result.json()).data, { likeCount: method === "PUT" ? 3 : 2, isLiked: method === "PUT" }); }
  assert.deepEqual((await (await call("GET")).json()).data, { likeCount: 2, isLiked: false });
  for (const failure of ["write-error", "summary-error"]) { mode = failure; const result = await call("PUT"); assert.equal(result.status, 503); assert.deepEqual(await result.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } }); }
});
