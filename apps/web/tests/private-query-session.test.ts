import assert from "node:assert/strict";
import test from "node:test";
import type { createClient } from "../lib/supabase/client";
import { createQueryClient } from "../lib/query-client";
import { createPrivateQuerySession, observePrivateSession } from "../lib/private-query-session";

test("session transition clears caches, cancels queries and isolates late work", async () => {
  const client = createQueryClient(); let inactive = 0; let callbacks = 0; let abort = false;
  const scope = createPrivateQuerySession("a", client, () => inactive++);
  client.setQueryData(["user", "a", "feed"], "private");
  let resolve!: (value: string) => void;
  const pending = client.fetchQuery({ queryKey: ["user", "a", "pending"], queryFn: ({ signal }) => new Promise<string>((done) => { resolve = done; signal.addEventListener("abort", () => { abort = true; }); }) });
  const mutation = client.getMutationCache().build(client, { mutationFn: () => new Promise<string>((done) => { finish = done; }), onSuccess: () => callbacks++ });
  let finish!: (value: string) => void;
  const operation = mutation.execute(undefined);
  await Promise.resolve(); await Promise.resolve();
  scope.authChanged("a"); assert.equal(scope.isActive(), true); assert.equal(client.getQueryData(["user", "a", "feed"]), "private");
  scope.authChanged("b"); assert.equal(scope.isActive(), false); assert.equal(inactive, 1); assert.equal(abort, true);
  assert.equal(client.getQueryCache().getAll().length, 0); assert.equal(client.getMutationCache().getAll().length, 0);
  resolve("late"); finish("done"); await pending.catch(() => {}); await operation;
  scope.guard(() => callbacks++)(); assert.equal(callbacks, 0);
  assert.equal(client.getQueryData(["user", "a", "pending"]), undefined);
  scope.deactivate(); assert.equal(inactive, 1);
  const next = createQueryClient(); assert.equal(next.getQueryData(["user", "a", "feed"]), undefined); next.clear();
});

test("auth observer handles termination, refresh and unsubscribe", async () => {
  const client = createQueryClient(); let event: ((event: string, session: { user: { id: string } } | null) => void) | undefined;
  let unsubscribed = 0; let refreshed = 0;
  const auth = { onAuthStateChange: (callback: typeof event) => { event = callback; return { data: { subscription: { unsubscribe: () => unsubscribed++ } } }; } } as unknown as ReturnType<typeof createClient>["auth"];
  const scope = createPrivateQuerySession("a", client, () => {});
  const unsubscribe = observePrivateSession(auth, scope, () => refreshed++);
  event?.("TOKEN_REFRESHED", { user: { id: "a" } }); assert.equal(scope.isActive(), true);
  event?.("SIGNED_OUT", null); await Promise.resolve(); assert.equal(scope.isActive(), false); assert.equal(refreshed, 1);
  unsubscribe(); assert.equal(unsubscribed, 1);
});
