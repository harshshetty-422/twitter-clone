import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createNotificationSockets } from "../src/lib/notification-sockets.js";

test("socket handshake verifies identity, isolates rooms and expires sessions", async (t) => {
  const previous = process.env.FRONTEND_ORIGIN; process.env.FRONTEND_ORIGIN = "http://localhost:3000";
  const user = "11111111-1111-4111-8111-111111111111"; const other = "22222222-2222-4222-8222-222222222222";
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input)); const token = new Headers(init?.headers).get("authorization") ?? "";
    const id = token.includes(".bad") ? other : user;
    if (url.pathname.endsWith("/user")) return Response.json({ id, email: "test@example.test", email_confirmed_at: "yes" });
    return Response.json([{ id }]);
  };
  const server = createServer((_req, res) => res.end());
  const sockets = createNotificationSockets(server, { getConfig: () => ({ url: "https://example.test", publishableKey: "sb_publishable_test" }), createClient: (config, token) => createRequestSupabaseClient(config, token, fetcher) });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(async () => { await sockets.stop(); if (previous === undefined) delete process.env.FRONTEND_ORIGIN; else process.env.FRONTEND_ORIGIN = previous; });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/socket.io/?EIO=4&transport=polling`;
  const headers = { origin: "http://localhost:3000" };
  assert.equal((await fetch(base, { headers: { origin: "http://evil.test" } })).status, 403);
  async function connect(exp: number, recipientId?: string) {
    const start = await (await fetch(base, { headers })).text(); const sid = JSON.parse(start.slice(1)).sid as string;
    const url = `${base}&sid=${sid}`; const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
    await fetch(url, { method: "POST", headers: { ...headers, "content-type": "text/plain" }, body: `40${JSON.stringify({ token: `a.${payload}.sig`, recipientId })}` });
    return { url, initial: await (await fetch(url, { headers })).text() };
  }
  const denied = await connect(Math.floor(Date.now() / 1000) - 1); assert.match(denied.initial, /Unauthorized/);
  const active = await connect(Math.floor(Date.now() / 1000) + 3, other); assert.match(active.initial, /notifications:changed/);
  const waiting = fetch(active.url, { headers }).then((response) => response.text());
  sockets.changed(other);
  assert.equal(await Promise.race([waiting.then(() => "delivered"), new Promise<string>((resolve) => setTimeout(() => resolve("waiting"), 100))]), "waiting");
  for (let i = 0; i < 30; i++) sockets.changed(user);
  const update = await waiting; assert.match(update, /notifications:changed/);
  assert.equal((update.match(/notifications:changed/g) ?? []).length, 1);
  const overflow = fetch(active.url, { headers }).then((response) => response.text());
  for (let i = 0; i <= 1000; i++) sockets.changed(`recipient-${i}`);
  assert.match(await overflow, /notifications:changed/);
  const recovery = fetch(active.url, { headers }).then((response) => response.text()); sockets.recovered(); assert.match(await recovery, /notifications:changed/);
  const expired = await (await fetch(active.url, { headers })).text(); assert.match(expired, /41|1/);
});
