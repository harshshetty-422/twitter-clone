import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Client } from "pg";
import { app } from "../src/app.js";
import { createMediaCleanupWorker } from "../src/lib/media-cleanup-worker.js";
import { createNotificationListener } from "../src/lib/notification-listener.js";
import { createNotificationSockets } from "../src/lib/notification-sockets.js";
import { createServerShutdown } from "../src/lib/server-shutdown.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";

test("listener failure leaves REST available and shutdown closes socket HTTP once after active cleanup", async () => {
  const original = process.env.FRONTEND_ORIGIN; process.env.FRONTEND_ORIGIN = "http://localhost:3000";
  const server = createServer(app); let closed = 0; const close = server.close.bind(server);
  server.close = ((...args: Parameters<typeof server.close>) => { closed++; return close(...args); }) as typeof server.close;
  const user = "11111111-1111-4111-8111-111111111111";
  const fetcher: typeof fetch = async (input) => new URL(String(input)).pathname.endsWith("/user") ? Response.json({ id: user, email: "test@example.test", email_confirmed_at: "yes" }) : Response.json([{ id: user }]);
  const sockets = createNotificationSockets(server, { getConfig: () => ({ url: "https://example.test", publishableKey: "sb_publishable_test" }), createClient: (config, token) => createRequestSupabaseClient(config, token, fetcher) });
  class Offline extends EventEmitter { async connect() { throw new Error("offline"); } async query() {} async end() { this.emit("end"); } }
  const listener = createNotificationListener({}, sockets.changed, sockets.recovered, () => new Offline() as unknown as Client); listener.start();
  let finish!: () => void; const active = new Promise<void>((resolve) => { finish = resolve; }); let cleanupStarted!: () => void;
  const started = new Promise<void>((resolve) => { cleanupStarted = resolve; });
  const cleanup = createMediaCleanupWorker({ run: async () => { cleanupStarted(); await active; }, onError: () => assert.fail() }); cleanup.start(); await started;
  server.listen(0, "127.0.0.1"); await once(server, "listening"); const addr = server.address(); assert.ok(addr && typeof addr !== "string");
  const origin = `http://127.0.0.1:${addr.port}`; assert.equal((await fetch(`${origin}/health`)).status, 200);
  assert.equal((await fetch(`${origin}/api/notifications`)).status, 401);
  const endpoint = `${origin}/socket.io/?EIO=4&transport=polling`, headers = { origin: "http://localhost:3000" };
  const handshake = await fetch(endpoint, { headers }); assert.equal(handshake.status, 200); const sid = JSON.parse((await handshake.text()).slice(1)).sid;
  const url = `${endpoint}&sid=${sid}`, token = `a.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 60 })).toString("base64url")}.sig`;
  await fetch(url, { method: "POST", headers: { ...headers, "content-type": "text/plain" }, body: `40${JSON.stringify({ token })}` });
  assert.match(await (await fetch(url, { headers })).text(), /notifications:changed/);
  let mediaClosed = false; const shutdown = createServerShutdown(cleanup, sockets, () => listener, async () => { mediaClosed = true; });
  const stopping = shutdown(); assert.equal(stopping, shutdown()); await new Promise((resolve) => setTimeout(resolve, 30)); assert.equal(mediaClosed, false);
  finish(); await stopping; assert.equal(mediaClosed, true); assert.equal(closed, 1); assert.equal(server.listening, false);
  if (original === undefined) delete process.env.FRONTEND_ORIGIN; else process.env.FRONTEND_ORIGIN = original;
});
