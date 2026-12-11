import assert from "node:assert/strict";
import test from "node:test";
import { ApiClientError, createApiClient } from "../lib/api-client";
import type { createClient } from "../lib/supabase/client";

test("authenticated API client validates responses and confines credentials", async () => {
  const oldUrl = process.env.NEXT_PUBLIC_API_URL; const oldFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test";
  let token: string | null = "first.token.value";
  let calls = 0; let lastUrl = ""; let lastInit: RequestInit | undefined;
  let userId = "user-a";
  const supabase = { auth: { getSession: async () => ({ data: { session: token ? { access_token: token, user: { id: userId } } : null }, error: null }) } } as unknown as ReturnType<typeof createClient>;
  const client = createApiClient("user-a", supabase);
  const isText = (value: unknown): value is string => typeof value === "string";
  const run = (path = "/api/items") => client.request(path, isText);
  const fails = async (promise: Promise<unknown>, code: string, status: number | null) => assert.rejects(promise, (error: unknown) => error instanceof ApiClientError && error.code === code && error.status === status);
  try {
    globalThis.fetch = async (url, init) => { calls++; lastUrl = String(url); lastInit = init; return Response.json({ data: "ok" }); };
    assert.equal(await run("/api/items?limit=3"), "ok");
    assert.equal(lastUrl, "https://api.example.test/api/items?limit=3");
    assert.equal(new Headers(lastInit?.headers).get("authorization"), "Bearer first.token.value");
    assert.equal(lastInit?.redirect, "error"); assert.equal(lastInit?.credentials, "omit"); assert.equal(lastInit?.cache, "no-store");
    token = "second.token.value";
    assert.equal(await client.request("/api/items", isText, { method: "POST", body: { content: "hello" } }), "ok");
    assert.equal(new Headers(lastInit?.headers).get("authorization"), "Bearer second.token.value");
    assert.equal(lastInit?.body, JSON.stringify({ content: "hello" }));
    assert.equal(new Headers(lastInit?.headers).get("content-type"), "application/json");
    await client.request("/api/posts", isText, { method: "POST", body: { content: "hello" }, idempotencyKey: "key-123" });
    assert.equal(new Headers(lastInit?.headers).get("idempotency-key"), "key-123");
    const image = new FormData(); image.append("file", new Blob(["image"], { type: "image/png" }), "avatar.png");
    await client.request("/api/profiles/me/avatar", isText, { method: "POST", body: image, idempotencyKey: "avatar-key" });
    assert.equal(lastInit?.body, image); assert.equal(new Headers(lastInit?.headers).get("content-type"), null);
    assert.equal(new Headers(lastInit?.headers).get("authorization"), "Bearer second.token.value");
    globalThis.fetch = async () => new Response(null, { status: 204 });
    assert.equal(await client.request("/api/posts/id", (value): value is undefined => value === undefined, { method: "DELETE", expectNoContent: true }), undefined);
    await fails(client.request("/api/posts/id", isText, { method: "DELETE" }), "INVALID_RESPONSE", 204);
    globalThis.fetch = async (url, init) => { calls++; lastUrl = String(url); lastInit = init; return Response.json({ data: "ok" }); };
    for (const method of ["GET", "POST", "PATCH", "PUT", "DELETE"] as const) { await client.request("/api/items", isText, { method }); assert.equal(lastInit?.method, method); }
    await client.request("/api/items", isText, { headers: { Authorization: "Bearer injected" } } as never);
    assert.equal(new Headers(lastInit?.headers).get("authorization"), "Bearer second.token.value");
    const before = calls;
    for (const path of ["https://evil.test/x", "//evil.test/x", "/\\evil.test", "/api/#fragment"]) await fails(run(path), "INVALID_REQUEST", null);
    assert.equal(calls, before);
    token = null; await fails(run(), "AUTH_REQUIRED", 401); assert.equal(calls, before); token = "third.token.value";
    userId = "user-b"; await fails(run(), "AUTH_REQUIRED", 401); assert.equal(calls, before); userId = "user-a";
    const broken = createApiClient("user-a", { auth: { getSession: async () => { throw new Error("private auth detail"); } } } as unknown as ReturnType<typeof createClient>);
    await fails(broken.request("/api/items", isText), "AUTH_UNAVAILABLE", null);
    process.env.NEXT_PUBLIC_API_URL = "http://untrusted.example.test"; await fails(run(), "INVALID_CONFIGURATION", null);
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.test";
    for (const [status, code] of [[401, "UNAUTHORIZED"], [403, "FORBIDDEN"], [409, "CONFLICT"]] as const) {
      globalThis.fetch = async () => Response.json({ error: { code, message: "secret server detail" } }, { status });
      await assert.rejects(run(), (error: unknown) => error instanceof ApiClientError && error.code === code && error.status === status && !error.message.includes("secret"));
    }
    globalThis.fetch = async () => { throw new Error("sensitive network detail"); }; await fails(run(), "NETWORK_ERROR", null);
    globalThis.fetch = async () => new Response("not json", { status: 502 }); await fails(run(), "INVALID_RESPONSE", 502);
    globalThis.fetch = async () => Response.json({ data: 123 }); await fails(run(), "INVALID_RESPONSE", 200);
    globalThis.fetch = async () => Response.json({ error: { code: "INJECTED", message: "private" } }, { status: 401 }); await fails(run(), "INVALID_RESPONSE", 401);
    globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: "https://evil.test" } }); await fails(run(), "INVALID_RESPONSE", 302);
    const controller = new AbortController(); controller.abort(); await fails(client.request("/api/items", isText, { signal: controller.signal }), "CANCELLED", null);
    const pending = new AbortController(); globalThis.fetch = async (_url, init) => { pending.abort(); assert.equal(init?.signal, pending.signal); throw new Error(); };
    await fails(client.request("/api/items", isText, { signal: pending.signal }), "CANCELLED", null);
    let active = true; let finish!: (value: Response) => void;
    globalThis.fetch = async () => new Promise<Response>((resolve) => { finish = resolve; });
    const scoped = createApiClient("user-a", supabase, () => active);
    const late = scoped.request("/api/items", isText); await Promise.resolve(); await Promise.resolve();
    active = false; finish(Response.json({ data: "old data" })); await fails(late, "CANCELLED", null);
    await fails(scoped.request("/api/items", isText), "CANCELLED", null);
  } finally { globalThis.fetch = oldFetch; if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = oldUrl; }
});
