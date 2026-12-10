import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createRepliesRouter } from "../src/routes/replies.js";
import { handleApiError } from "../src/middleware/errors.js";

test("replies authenticate, validate, replay the same key and enforce owner deletion", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111", post = "22222222-2222-4222-8222-222222222222", id = "33333333-3333-4333-8333-333333333333", key = "44444444-4444-4444-8444-444444444444";
  let stored: { id: string; post_id: string; user_id: string; content: string; created_at: string } | undefined;
  let simulatedNotifications = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "yes", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json([{ id: user, username: "alice", display_name: "Alice", avatar_url: null }]);
    if (url.pathname.endsWith("/posts")) return Response.json([{ id: post }]);
    if (url.pathname.endsWith("/replies")) {
      if (init?.method === "POST") {
        const value = JSON.parse(String(init.body)); assert.equal(value.user_id, user); assert.equal(value.idempotency_key, key);
        if (stored) return Response.json([]);
        stored = { id, post_id: post, user_id: user, content: value.content, created_at: "2026-01-01T00:00:00.123456Z" }; simulatedNotifications++; return Response.json([stored]);
      }
      if (init?.method === "DELETE") { assert.equal(url.searchParams.get("user_id"), `eq.${user}`); const old = stored; stored = undefined; if (old) simulatedNotifications--; return Response.json(old ? [{ id }] : []); }
      return Response.json(stored ? [stored] : []);
    }
    throw new Error("Unexpected request");
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api", createRepliesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(async () => { server.close(); await once(server, "close"); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`; const headers = { authorization: "Bearer valid.valid.valid", "content-type": "application/json", "idempotency-key": key };
  assert.equal((await fetch(`${base}/posts/${post}/replies`)).status, 401);
  assert.equal((await fetch(`${base}/posts/${post}/replies`, { method: "POST", headers, body: JSON.stringify({ content: " ", userId: user }) })).status, 400);
  const create = () => fetch(`${base}/posts/${post}/replies`, { method: "POST", headers, body: JSON.stringify({ content: "hello" }) });
  const first = await create(); assert.equal(first.status, 201); const body = await first.json();
  const retry = await create(); assert.equal(retry.status, 201); assert.deepEqual(await retry.json(), body);
  const concurrent = await Promise.all([create(), create()]);
  for (const response of concurrent) { assert.equal(response.status, 201); assert.deepEqual(await response.json(), body); }
  assert.equal(simulatedNotifications, 1);
  const conflict = await fetch(`${base}/posts/${post}/replies`, { method: "POST", headers, body: JSON.stringify({ content: "different" }) });
  assert.equal(conflict.status, 409);
  const list = await fetch(`${base}/posts/${post}/replies`, { headers }); assert.equal(list.status, 200); assert.equal((await list.json()).data.items.length, 1);
  assert.equal((await fetch(`${base}/posts/${post}/replies?cursor=bad`, { headers })).status, 400);
  assert.equal((await fetch(`${base}/replies/${id}`, { method: "DELETE", headers })).status, 204);
  assert.equal(simulatedNotifications, 0);
});

test("reply pagination preserves tied timestamps, UUID boundaries and microseconds", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111", post = "22222222-2222-4222-8222-222222222222";
  const timestamp = "2026-01-01T00:00:00.123456Z";
  const rows = Array.from({ length: 41 }, (_, index) => ({ id: `33333333-3333-4333-8333-${String(index + 1).padStart(12, "0")}`, post_id: post, user_id: user, content: `reply ${index}`, created_at: timestamp }));
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "yes", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json([{ id: user, username: "alice", display_name: "Alice", avatar_url: null }]);
    if (url.pathname.endsWith("/posts")) return Response.json([{ id: post }]);
    if (url.pathname.endsWith("/replies")) {
      assert.equal(url.searchParams.get("order"), "created_at.asc,id.asc");
      assert.equal(url.searchParams.get("limit"), "21");
      const filter = url.searchParams.get("or");
      if (!filter) return Response.json(rows.slice(0, 21));
      assert.match(filter, /created_at\.gt\.2026-01-01T00:00:00\.123456Z/);
      const cursor = /id\.gt\.([0-9a-f-]{36})/.exec(filter)?.[1]; assert.ok(cursor);
      return Response.json(rows.filter((row) => row.id > cursor).slice(0, 21));
    }
    throw new Error("Unexpected request");
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api", createRepliesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(async () => { server.close(); await once(server, "close"); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  let cursor: string | null = null; const found: string[] = [];
  for (let page = 0; page < 3; page++) {
    const suffix = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    const response = await fetch(`http://127.0.0.1:${address.port}/api/posts/${post}/replies${suffix}`, { headers: { authorization: "Bearer valid.valid.valid" } });
    assert.equal(response.status, 200); const body = await response.json() as { data: { items: { id: string }[]; nextCursor: string | null } };
    found.push(...body.data.items.map((item) => item.id)); cursor = body.data.nextCursor;
    if (page < 2) { assert.ok(cursor); assert.equal(JSON.parse(Buffer.from(cursor, "base64url").toString()).createdAt, timestamp); } else assert.equal(cursor, null);
  }
  assert.deepEqual(found, rows.map((row) => row.id)); assert.equal(new Set(found).size, 41);
});
