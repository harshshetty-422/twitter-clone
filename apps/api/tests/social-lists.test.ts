import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { handleApiError } from "../src/middleware/errors.js";

test("social lists use stable directional pagination and viewer-relative relationships", async (t) => {
  const viewer = "11111111-1111-4111-8111-111111111111";
  const owner = "22222222-2222-4222-8222-222222222222";
  const ids = Array.from({ length: 21 }, (_, i) => `00000000-0000-4000-8000-${String(100 - i).padStart(12, "0")}`);
  const time = "2026-01-01T12:00:00.123456+00:00";
  let mode = "page"; let listUrl: URL | undefined;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const token = new Headers(init?.headers).get("authorization");
    if (url.pathname.endsWith("/user")) return Response.json({ id: viewer, email: "test@example.test", email_confirmed_at: "date", is_anonymous: false });
    assert.equal(token, "Bearer valid.valid.valid");
    if (url.pathname.endsWith("/profiles")) {
      if (url.searchParams.get("select") === "id" && url.searchParams.has("id")) return Response.json(mode === "onboarding" ? [] : [{ id: viewer }]);
      if (url.searchParams.has("username")) {
        if (mode === "profile-error") return Response.json({ message: "private" }, { status: 400 });
        return Response.json(mode === "missing" ? [] : [{ id: owner }]);
      }
      if (mode === "batch-error") return Response.json({ message: "private" }, { status: 400 });
      return Response.json((mode === "second" ? [ids[20]] : ids.slice(0, 20)).map((id, i) => ({ id, username: `user${i}`, display_name: `User ${i}`, avatar_url: null })));
    }
    if (url.searchParams.has("order")) {
      listUrl = url;
      if (mode === "list-error") return Response.json({ message: "private" }, { status: 400 });
      const followers = url.searchParams.get("following_id") === `eq.${owner}`;
      assert.equal(url.searchParams.get(followers ? "following_id" : "follower_id"), `eq.${owner}`);
      assert.equal(url.searchParams.get("order"), `created_at.desc,${followers ? "follower_id" : "following_id"}.desc`);
      assert.equal(url.searchParams.get("limit"), "21");
      const selected = mode === "empty" ? [] : mode === "second" ? [ids[20]] : ids;
      return Response.json(selected.map((id) => ({ follower_id: followers ? id : owner, following_id: followers ? owner : id, created_at: time })));
    }
    if (url.searchParams.get("follower_id") === `eq.${viewer}`) return Response.json([{ follower_id: viewer, following_id: ids[0] }]);
    assert.equal(url.searchParams.get("following_id"), `eq.${viewer}`);
    return Response.json([{ follower_id: ids[1], following_id: viewer }]);
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  t.after(async () => { server.close(); await once(server, "close"); });
  const base = `http://127.0.0.1:${address.port}`;
  const call = (path: string, token = true) => fetch(base + path, { headers: token ? { authorization: "Bearer valid.valid.valid" } : {} });
  for (const direction of ["followers", "following"]) {
    mode = "page";
    const response = await call(`/api/profiles/owner/${direction}`); assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store");
    const page = (await response.json()).data; assert.equal(page.items.length, 20); assert.equal(page.items[0].id, ids[0]);
    assert.equal(page.items[0].isFollowing, true); assert.equal(page.items[0].followsYou, false);
    assert.equal(page.items[1].isFollowing, false); assert.equal(page.items[1].followsYou, true);
    assert.deepEqual(Object.keys(page.items[0]).sort(), ["avatarUrl", "displayName", "followsYou", "id", "isFollowing", "username"]);
    assert.ok(page.nextCursor); mode = "second";
    const next = (await (await call(`/api/profiles/owner/${direction}?cursor=${page.nextCursor}`)).json()).data;
    assert.equal(next.items[0].id, ids[20]); assert.equal(next.nextCursor, null);
    const column = direction === "followers" ? "follower_id" : "following_id";
    assert.equal(listUrl?.searchParams.get("or"), `(created_at.lt.${time},and(created_at.eq.${time},${column}.lt.${ids[19]}))`);
    mode = "empty"; assert.deepEqual((await (await call(`/api/profiles/owner/${direction}`)).json()).data, { items: [], nextCursor: null });
  }
  for (const path of ["/api/profiles/Bad!/followers", "/api/profiles/owner/following?cursor=invalid", "/api/profiles/owner/followers?cursor=a&cursor=b", "/api/profiles/owner/followers?limit=20"]) assert.equal((await call(path)).status, 400);
  for (const direction of ["followers", "following"]) for (const invalid of ["2025-02-29T12:00:00Z", "2026-04-31T12:00:00Z", "2026-01-01T00:00:00+16:00"]) {
    const cursor = Buffer.from(JSON.stringify({ createdAt: invalid, id: ids[0] })).toString("base64url");
    const response = await call(`/api/profiles/owner/${direction}?cursor=${cursor}`);
    assert.equal(response.status, 400); assert.deepEqual(await response.json(), { error: { code: "INVALID_REQUEST", message: "Invalid request" } });
  }
  assert.equal((await call("/api/profiles/owner/followers", false)).status, 401);
  mode = "onboarding"; assert.equal((await call("/api/profiles/owner/followers")).status, 403);
  mode = "missing"; assert.equal((await call("/api/profiles/owner/followers")).status, 404);
  for (const failure of ["profile-error", "list-error", "batch-error"]) { mode = failure; const result = await call("/api/profiles/owner/followers"); assert.equal(result.status, 503); assert.deepEqual(await result.json(), { error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" } }); }
});

test("cursor boundaries traverse tied timestamps without gaps or duplicates", async (t) => {
  const viewer = "11111111-1111-4111-8111-111111111111";
  const owner = "22222222-2222-4222-8222-222222222222";
  const records = Array.from({ length: 47 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(1000 - i).padStart(12, "0")}`, createdAt: i < 25 ? "2026-01-03T12:00:00.123456+00:00" : "2026-01-02T12:00:00.123456+00:00" }));
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: viewer, email: "test@example.test", email_confirmed_at: "date", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) {
      if (url.searchParams.get("select") === "id") return Response.json([{ id: url.searchParams.has("username") ? owner : viewer }]);
      const selected = url.searchParams.get("id") ?? "";
      return Response.json(records.filter((row) => selected.includes(row.id)).map((row, i) => ({ id: row.id, username: `user${i}`, display_name: "User", avatar_url: null })).reverse());
    }
    if (!url.searchParams.has("order")) return Response.json([]);
    const followers = url.searchParams.get("following_id") === `eq.${owner}`;
    const column = followers ? "follower_id" : "following_id";
    assert.equal(url.searchParams.get("order"), `created_at.desc,${column}.desc`);
    const filter = url.searchParams.get("or");
    let filtered = records;
    if (filter) {
      const match = filter.match(/^\(created_at\.lt\.(.+),and\(created_at\.eq\.(.+),(?:follower_id|following_id)\.lt\.([0-9a-f-]+)\)\)$/);
      assert.ok(match); assert.equal(match[1], match[2]);
      filtered = records.filter((row) => row.createdAt < match[1]! || (row.createdAt === match[1] && row.id < match[3]!));
    }
    return Response.json(filtered.slice(0, 21).map((row) => ({ follower_id: followers ? row.id : owner, following_id: followers ? owner : row.id, created_at: row.createdAt })));
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  const app = express(); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string"); t.after(async () => { server.close(); await once(server, "close"); });
  for (const direction of ["followers", "following"]) {
    let cursor: string | null = null; const seen: string[] = []; const sizes: number[] = [];
    do {
      const response = await fetch(`http://127.0.0.1:${address.port}/api/profiles/owner/${direction}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { headers: { authorization: "Bearer valid.valid.valid" } });
      assert.equal(response.status, 200); const page: { items: { id: string }[]; nextCursor: string | null } = (await response.json()).data;
      sizes.push(page.items.length); seen.push(...page.items.map((item) => item.id)); cursor = page.nextCursor;
      assert.ok(sizes.length <= 3);
    } while (cursor);
    assert.deepEqual(sizes, [20, 20, 7]); assert.equal(new Set(seen).size, 47); assert.deepEqual(seen, records.map((row) => row.id));
  }
});
