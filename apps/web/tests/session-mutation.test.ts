import assert from "node:assert/strict";
import test from "node:test";
import { MutationObserver } from "@tanstack/react-query";
import { createQueryClient } from "../lib/query-client";
import { createPrivateQuerySession } from "../lib/private-query-session";
import { sessionMutationCallbacks, sessionMutationOptions } from "../lib/session-mutation";

function deferred<T>() {
  let resolve!: (value: T) => void; let reject!: (reason: Error) => void;
  const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

test("session-aware mutation runs normal mutation and per-call callbacks on same-user refresh", async () => {
  const client = createQueryClient(); const lease = createPrivateQuerySession("a", client, () => {}); const seen: string[] = [];
  const mark = (name: string) => () => { seen.push(name); return undefined; };
  const observer = new MutationObserver(client, sessionMutationOptions<string, Error, string, string>(lease, { mutationFn: async (value) => value }, {
    onMutate: (effects) => { effects.commit(mark("mutate")); return "context"; },
    onSuccess: (effects) => { effects.commit(mark("success")); },
    onSettled: (effects) => { effects.commit(mark("settled")); },
  }));
  const unsubscribe = observer.subscribe(() => {}); lease.authChanged("a");
  await observer.mutate("value", sessionMutationCallbacks(lease, { onSuccess: (effects) => { effects.commit(mark("call-success")); }, onSettled: (effects) => { effects.commit(mark("call-settled")); } }));
  assert.deepEqual(seen, ["mutate", "success", "settled", "call-success", "call-settled"]); unsubscribe(); client.clear();
});

test("delayed success and error after logout or account switch cannot affect a new session", async () => {
  for (const result of ["success", "error"] as const) {
    const oldClient = createQueryClient(); const lease = createPrivateQuerySession("a", oldClient, () => {}); const pending = deferred<string>();
    const newClient = createQueryClient(); let sideEffects = 0;
    const mark = () => { sideEffects++; newClient.setQueryData(["new"], "stale"); return undefined; };
    const observer = new MutationObserver(oldClient, sessionMutationOptions<string, Error, void, unknown>(lease, { mutationFn: () => pending.promise }, {
      onSuccess: (effects) => { effects.commit(mark); }, onError: (effects) => { effects.commit(mark); }, onSettled: (effects) => { effects.commit(mark); },
    }));
    const unsubscribe = observer.subscribe(() => {});
    const operation = observer.mutate(undefined, sessionMutationCallbacks(lease, { onSuccess: (effects) => { effects.commit(mark); }, onError: (effects) => { effects.commit(mark); }, onSettled: (effects) => { effects.commit(mark); } }));
    await Promise.resolve(); await Promise.resolve(); lease.authChanged(result === "success" ? null : "b");
    if (result === "success") pending.resolve("old"); else pending.reject(new Error("failure"));
    await operation.catch(() => {}); assert.equal(sideEffects, 0); assert.equal(newClient.getQueryData(["new"]), undefined);
    unsubscribe(); oldClient.clear(); newClient.clear();
  }
});

test("async callbacks must recheck their original lease after a new login to the same account", async () => {
  const oldClient = createQueryClient(); const oldLease = createPrivateQuerySession("a", oldClient, () => {});
  const waiting = deferred<void>(); const started = deferred<void>(); let sideEffects = 0; let submitted = 0;
  const observer = new MutationObserver(oldClient, sessionMutationOptions<string, Error, void, unknown>(oldLease, { mutationFn: async () => { submitted++; return "ok"; } }, {
    onMutate: async (effects) => { started.resolve(); await waiting.promise; effects.commit(() => { sideEffects++; return undefined; }); },
  }));
  const operation = observer.mutate(undefined); await started.promise; oldLease.deactivate();
  const newClient = createQueryClient(); const newLease = createPrivateQuerySession("a", newClient, () => {});
  waiting.resolve(); await operation.catch(() => {}); assert.equal(submitted, 0); assert.equal(sideEffects, 0); assert.equal(newLease.isActive(), true);
  oldClient.clear(); newClient.clear();
});

test("an async success callback rechecks the lease after awaiting", async () => {
  const client = createQueryClient(); const lease = createPrivateQuerySession("a", client, () => {});
  const waiting = deferred<void>(); const started = deferred<void>(); let sideEffects = 0;
  const observer = new MutationObserver(client, sessionMutationOptions<string, Error, void, unknown>(lease, { mutationFn: async () => "ok" }, {
    onSuccess: async (effects) => { started.resolve(); await waiting.promise; effects.commit(() => { sideEffects++; return undefined; }); },
  }));
  const operation = observer.mutate(undefined); await started.promise; lease.deactivate(); waiting.resolve(); await operation;
  assert.equal(sideEffects, 0); client.clear();
});

test("an async per-call callback cannot commit after account switching", async () => {
  const client = createQueryClient(); const lease = createPrivateQuerySession("a", client, () => {});
  const waiting = deferred<void>(); const finished = deferred<void>(); const started = deferred<void>(); let sideEffects = 0;
  const observer = new MutationObserver(client, sessionMutationOptions<string, Error, void, unknown>(lease, { mutationFn: async () => "ok" }));
  const unsubscribe = observer.subscribe(() => {});
  await observer.mutate(undefined, sessionMutationCallbacks(lease, { onSuccess: async (effects) => { started.resolve(); await waiting.promise; effects.commit(() => { sideEffects++; return undefined; }); finished.resolve(); } }));
  await started.promise; lease.authChanged("b"); waiting.resolve(); await finished.promise;
  assert.equal(sideEffects, 0); unsubscribe(); client.clear();
});
