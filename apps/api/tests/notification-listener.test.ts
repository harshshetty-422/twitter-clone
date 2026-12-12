import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import type { Client } from "pg";
import { createNotificationListener } from "../src/lib/notification-listener.js";

test("listener ignores malformed signals, reconnects and resynchronizes, then stops", async () => {
  const clients: FakeClient[] = []; const ids: string[] = []; let resync = 0;
  class FakeClient extends EventEmitter {
    ended = false;
    async connect() {}
    async query(sql: string) { assert.equal(sql, "LISTEN notification_changes"); }
    async end() { this.ended = true; this.emit("end"); }
  }
  const listener = createNotificationListener({}, (id) => ids.push(id), () => { resync++; }, () => {
    const client = new FakeClient(); clients.push(client); return client as unknown as Client;
  });
  listener.start(); await new Promise((resolve) => setImmediate(resolve));
  const first = clients[0]!; assert.equal(resync, 1);
  first.emit("notification", { channel: "wrong", payload: "11111111-1111-4111-8111-111111111111" });
  first.emit("notification", { channel: "notification_changes", payload: "invalid" });
  first.emit("notification", { channel: "notification_changes", payload: "11111111-1111-4111-8111-111111111111" });
  assert.deepEqual(ids, ["11111111-1111-4111-8111-111111111111"]);
  first.emit("error", new Error("disconnected"));
  await new Promise((resolve) => setTimeout(resolve, 650));
  assert.equal(clients.length, 2); assert.equal(resync, 2);
  await listener.stop(); assert.equal(clients[1]!.ended, true);
  await new Promise((resolve) => setTimeout(resolve, 550)); assert.equal(clients.length, 2);
});

test("shutdown cancels a scheduled retry after listener failure", async () => {
  let attempts = 0; let ended = 0;
  class FailedClient extends EventEmitter {
    async connect() { throw new Error("offline"); }
    async query() {}
    async end() { ended++; this.emit("end"); }
  }
  const listener = createNotificationListener({}, () => assert.fail("unexpected event"), () => assert.fail("unexpected recovery"), () => { attempts++; return new FailedClient() as unknown as Client; });
  listener.start(); await new Promise((resolve) => setImmediate(resolve));
  assert.equal(attempts, 1); assert.equal(ended, 1);
  await listener.stop(); await new Promise((resolve) => setTimeout(resolve, 650)); assert.equal(attempts, 1);
});
