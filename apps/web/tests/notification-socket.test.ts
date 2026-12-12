import assert from "node:assert/strict";
import test from "node:test";
import type { Socket } from "socket.io-client";
import { createNotificationSocket } from "../lib/notification-socket";
import { createPrivateQuerySession } from "../lib/private-query-session";
import { createQueryClient } from "../lib/query-client";

type Listener = (...args: string[]) => void;
class FakeSocket {
  auth: Socket["auth"] = {};
  handlers = new Map<string, Set<Listener>>();
  connects = 0; disconnects = 0; handshakes: object[] = [];
  on(name: string, callback: Listener) { const set = this.handlers.get(name) ?? new Set(); set.add(callback); this.handlers.set(name, set); return this; }
  off(name: string, callback: Listener) { this.handlers.get(name)?.delete(callback); return this; }
  connect() { this.connects++; if (typeof this.auth === "function") this.auth((payload) => this.handshakes.push(payload)); return this; }
  disconnect() { this.disconnects++; return this; }
  emit(name: string, ...args: string[]) { for (const callback of this.handlers.get(name) ?? []) callback(...args); }
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
const session = (id: string, token: string) => ({ user: { id }, access_token: token, expires_at: Math.floor(Date.now() / 1000) + 600 });

test("handshakes use current tokens and events invalidate on connection and recovery", async () => {
  const cache = createQueryClient(); const lease = createPrivateQuerySession("a", cache, () => {}); const transport = new FakeSocket();
  let token = "first"; let invalidations = 0;
  const manager = createNotificationSocket({ userId: "a", lease, auth: { getSession: async () => ({ data: { session: session("a", token) }, error: null }) } as never, invalidate: () => { invalidations++; }, makeSocket: () => transport as unknown as Socket, getOrigin: () => "https://example.test" });
  manager.start(); manager.start(); await flush(); assert.equal(transport.connects, 1); assert.deepEqual(transport.handshakes, [{ token: "first" }]);
  transport.emit("connect"); transport.emit("notifications:changed"); assert.equal(invalidations, 2);
  token = "second"; transport.emit("disconnect", "transport close"); transport.connect(); await flush(); transport.emit("connect");
  assert.deepEqual(transport.handshakes.at(-1), { token: "second" }); assert.equal(invalidations, 3);
  token = "third"; manager.tokenRefreshed(); await flush(); assert.deepEqual(transport.handshakes.at(-1), { token: "third" });
  transport.emit("disconnect", "io server disconnect"); await flush(); assert.equal(transport.connects, 4);
  transport.emit("disconnect", "io server disconnect"); assert.equal(transport.connects, 4);
  manager.stop(); assert.equal(transport.handlers.get("connect")?.size, 0); assert.equal(transport.handlers.get("notifications:changed")?.size, 0);
  transport.emit("notifications:changed"); assert.equal(invalidations, 3); cache.clear();
});

test("delayed authentication and callbacks cannot outlive a session or Strict Mode disposal", async () => {
  const cache = createQueryClient(); const lease = createPrivateQuerySession("a", cache, () => {}); const transport = new FakeSocket();
  let release!: (value: unknown) => void; let invalidations = 0;
  const manager = createNotificationSocket({ userId: "a", lease, auth: { getSession: () => new Promise((resolve) => { release = resolve; }) } as never, invalidate: () => { invalidations++; }, makeSocket: () => transport as unknown as Socket, getOrigin: () => "https://example.test" });
  const remove = lease.onDeactivate(() => manager.stop()); manager.start();
  const stale = [...(transport.handlers.get("notifications:changed") ?? [])][0]!;
  lease.authChanged("b"); release({ data: { session: session("a", "secret") }, error: null }); await flush(); stale();
  assert.deepEqual(transport.handshakes, []); assert.equal(invalidations, 0); assert.equal(transport.disconnects, 1);
  manager.tokenRefreshed(); manager.start(); assert.equal(transport.connects, 1); remove(); cache.clear();
});

test("invalid sessions send no token and do not create an authentication retry loop", async () => {
  const client = createQueryClient(); const lease = createPrivateQuerySession("a", client, () => {}); const transport = new FakeSocket();
  const manager = createNotificationSocket({ userId: "a", lease, auth: { getSession: async () => ({ data: { session: session("b", "other") }, error: null }) } as never, invalidate: () => assert.fail(), makeSocket: () => transport as unknown as Socket, getOrigin: () => "https://example.test" });
  manager.start(); await flush(); assert.deepEqual(transport.handshakes, [{}]);
  transport.emit("connect_error", "Unauthorized"); await flush(); assert.equal(transport.connects, 1);
  manager.stop(); client.clear();
});
