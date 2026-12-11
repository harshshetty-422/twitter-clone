import assert from "node:assert/strict";
import test from "node:test";
import { createMediaCleanupWorker } from "../src/lib/media-cleanup-worker.js";

function deferred() { let resolve!: () => void; const promise = new Promise<void>((done) => { resolve = done; }); return { promise, resolve }; }
async function flush() { await new Promise<void>((resolve) => setImmediate(resolve)); }
function clock() {
  const scheduled: { callback: () => void; delay: number; cancelled: boolean }[] = [];
  return {
    scheduled,
    schedule(callback: () => void, delay: number) { const item = { callback, delay, cancelled: false }; scheduled.push(item); return item as unknown as ReturnType<typeof setTimeout>; },
    cancel(timer: ReturnType<typeof setTimeout>) { (timer as unknown as { cancelled: boolean }).cancelled = true; },
  };
}

test("cleanup starts once and schedules the next pass after completion", async () => {
  const fake = clock(); let runs = 0;
  const worker = createMediaCleanupWorker({ ...fake, run: async () => { runs++; } });
  worker.start(); worker.start(); await flush();
  assert.equal(runs, 1); assert.equal(fake.scheduled.length, 1); assert.equal(fake.scheduled[0]!.delay, 900_000);
  fake.scheduled[0]!.callback(); await flush(); assert.equal(runs, 2); await worker.stop(); assert.equal(fake.scheduled[1]!.cancelled, true);
});

test("slow cleanup cannot overlap and shutdown waits for the active pass", async () => {
  const fake = clock(); const gate = deferred(); let runs = 0;
  const worker = createMediaCleanupWorker({ ...fake, run: async () => { runs++; if (runs === 2) await gate.promise; } });
  worker.start(); await flush(); const callback = fake.scheduled[0]!.callback;
  callback(); callback(); await flush(); assert.equal(runs, 2); assert.equal(fake.scheduled.length, 1);
  let stopped = false; const closing = worker.stop().then(() => { stopped = true; }); await flush(); assert.equal(stopped, false);
  gate.resolve(); await closing; assert.equal(stopped, true); assert.equal(fake.scheduled.length, 1); callback(); await flush(); assert.equal(runs, 2);
});

test("worker reports failures safely and retries on its next scheduled pass", async () => {
  const fake = clock(); let runs = 0; let errors = 0;
  const worker = createMediaCleanupWorker({ ...fake, run: async () => { if (++runs === 1) throw new Error("secret"); }, onError: () => { errors++; } });
  worker.start(); await flush(); assert.equal(errors, 1); assert.equal(fake.scheduled.length, 1);
  fake.scheduled[0]!.callback(); await flush(); assert.equal(runs, 2); assert.equal(errors, 1); await worker.stop();
});

test("stopping before start prevents a run and invalid rapid schedules are rejected", async () => {
  let runs = 0; const worker = createMediaCleanupWorker({ run: async () => { runs++; } });
  await worker.stop(); worker.start(); await flush(); assert.equal(runs, 0);
  assert.throws(() => createMediaCleanupWorker({ run: async () => {}, intervalMs: 999 }), /Invalid cleanup interval/);
});
