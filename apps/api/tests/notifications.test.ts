import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createNotificationsRouter } from "../src/routes/notifications.js";
import { handleApiError } from "../src/middleware/errors.js";
import { decodeCursor } from "../src/lib/cursor.js";

test("notification routes scope reads and idempotent writes to the authenticated recipient", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111"; const actor = "22222222-2222-4222-8222-222222222222";
  const id = "33333333-3333-4333-8333-333333333333"; let unread = true;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input)); const method = init?.method ?? "GET";
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "user@example.test", email_confirmed_at: "yes" });
    if (url.pathname.endsWith("/profiles")) return Response.json(url.searchParams.has("id") && !url.searchParams.get("id")!.startsWith("in.") ? [{ id: user }] : [{ id: actor, username: "actor", display_name: "Actor", avatar_url: null }]);
    assert.equal(url.searchParams.get("recipient_id"), `eq.${user}`);
    if (method === "PATCH") { if (!url.searchParams.has("id") || url.searchParams.get("id") === `eq.${id}`) unread = false; return new Response(null, { status: 204 }); }
    if (method === "HEAD") return new Response(null, { status: 200, headers: { "content-range": `0-0/${unread ? 1 : 0}` } });
    return Response.json(unread || url.searchParams.get("is_read") !== "eq.false" ? [{ id, recipient_id: user, actor_id: actor, type: "follow", post_id: null, reply_id: null, is_read: !unread, created_at: "2026-12-01T00:00:00Z" }] : []);
  };
  const auth = createAuthMiddleware({ getConfig: () => ({ url: "https://example.test", publishableKey: "sb_publishable_test" }), createClient: (config, token) => createRequestSupabaseClient(config, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/notifications", createNotificationsRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address(); assert.ok(address && typeof address !== "string"); const base = `http://127.0.0.1:${address.port}/api/notifications`;
  const call = (path: string, method = "GET", authorized = true) => fetch(base + path, { method, headers: authorized ? { authorization: "Bearer valid.valid.valid" } : {} });
  assert.equal((await call("", "GET", false)).status, 401);
  assert.equal((await call("?filter=wrong")).status, 400);
  assert.equal((await call("?cursor=bad")).status, 400);
  const list = await call("?filter=unread"); assert.equal(list.headers.get("cache-control"), "private, no-store"); assert.equal((await list.json()).data.items[0].actor.id, actor);
  assert.equal((await (await call("/unread-count")).json()).data.count, 1);
  assert.equal((await call(`/${id}/read`, "PATCH")).status, 200);
  assert.equal((await call(`/${id}/read`, "PATCH")).status, 200);
  assert.equal((await call("/read-all", "PATCH")).status, 200);
  assert.equal((await (await call("/unread-count")).json()).data.count, 0);
  assert.deepEqual((await (await call("?filter=unread")).json()).data.items, []);
});

test("notification pagination, authorization and cross-account read isolation", async (t) => {
  const a = "11111111-1111-4111-8111-111111111111", b = "22222222-2222-4222-8222-222222222222";
  const rows = Array.from({ length: 45 }, (_, i) => ({ id: `33333333-3333-4333-8333-${String(i + 1).padStart(12, "0")}`, recipient_id: a, actor_id: b, type: "follow", post_id: null, reply_id: null, is_read: i % 2 === 0, created_at: i < 30 ? "2026-12-01T00:00:00.123456Z" : "2026-11-30T00:00:00Z" }));
  rows.push({ ...rows[0]!, id: "44444444-4444-4444-8444-444444444444", recipient_id: b, actor_id: a, is_read: false });
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input)), token = new Headers(init?.headers).get("authorization") ?? "";
    const who = token.includes("accountb") ? b : a;
    if (url.pathname.endsWith("/user")) {
      if (token.includes("invalid")) return Response.json({ message: "invalid" }, { status: 401 });
      return Response.json({ id: who, email: "test@example.test", email_confirmed_at: token.includes("unverified") ? null : "yes" });
    }
    if (url.pathname.endsWith("/profiles")) return Response.json(url.searchParams.get("id")?.startsWith("in.") ? [{ id: who === a ? b : a, username: "actor", display_name: "Actor", avatar_url: null }] : token.includes("incomplete") ? [] : [{ id: who }]);
    assert.equal(url.searchParams.get("recipient_id"), `eq.${who}`);
    let selected = rows.filter((row) => row.recipient_id === who);
    if (url.searchParams.get("is_read") === "eq.false") selected = selected.filter((row) => !row.is_read);
    if (init?.method === "PATCH") { const id = url.searchParams.get("id"); for (const row of selected) if (!id || id === `eq.${row.id}`) row.is_read = true; return new Response(null, { status: 204 }); }
    if (init?.method === "HEAD") return new Response(null, { status: 200, headers: { "content-range": `0-0/${selected.length}` } });
    selected.sort((x, y) => y.created_at.localeCompare(x.created_at) || y.id.localeCompare(x.id));
    const boundary = url.searchParams.get("or");
    if (boundary) { const match = /created_at\.lt\.([^,]+),and\(created_at\.eq\.[^,]+,id\.lt\.([^)]+)\)/.exec(boundary); assert.ok(match); selected = selected.filter((row) => row.created_at < match[1]! || (row.created_at === match[1] && row.id < match[2]!)); }
    return Response.json(selected.slice(0, 21));
  };
  const auth = createAuthMiddleware({ getConfig: () => ({ url: "https://example.test", publishableKey: "sb_publishable_test" }), createClient: (config, token) => createRequestSupabaseClient(config, token, fetcher) });
  const app = express(); app.use(express.json()); app.use("/api/notifications", createNotificationsRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address(); assert.ok(address && typeof address !== "string"); const base = `http://127.0.0.1:${address.port}/api/notifications`;
  const call = (path: string, method = "GET", token = "valid.valid.valid") => fetch(base + path, { method, headers: { authorization: `Bearer ${token}` } });
  for (const [token, status] of [["invalid.invalid.invalid", 401], ["unverified.unverified.unverified", 403], ["incomplete.incomplete.incomplete", 403]] as const) assert.equal((await call("", "GET", token)).status, status);
  assert.equal((await call("/not-a-uuid/read", "PATCH")).status, 400);
  assert.equal((await (await call("/unread-count")).json()).data.count, 22);
  const all: string[] = []; let cursor: string | null = null;
  do { const response = await call(`?filter=all${cursor ? `&cursor=${cursor}` : ""}`); assert.equal(response.status, 200); const page = (await response.json()).data; all.push(...page.items.map((item: { id: string }) => item.id)); cursor = page.nextCursor; if (cursor) assert.ok(decodeCursor(cursor)); } while (cursor);
  assert.equal(all.length, 45); assert.equal(new Set(all).size, 45);
  const unread: string[] = []; cursor = null;
  do { const page = (await (await call(`?filter=unread${cursor ? `&cursor=${cursor}` : ""}`)).json()).data; unread.push(...page.items.map((item: { id: string }) => item.id)); cursor = page.nextCursor; } while (cursor);
  assert.equal(unread.length, 22); assert.equal(new Set(unread).size, 22);
  const foreignId = rows.at(-1)!.id; assert.equal((await call(`/${foreignId}/read`, "PATCH")).status, 200); assert.equal(rows.at(-1)!.is_read, false);
  assert.equal((await call(`/read-all`, "PATCH")).status, 200); assert.equal((await call(`/read-all`, "PATCH")).status, 200); assert.equal(rows.at(-1)!.is_read, false);
  assert.equal((await (await call("/unread-count", "GET", "accountb.accountb.accountb")).json()).data.count, 1);
});
