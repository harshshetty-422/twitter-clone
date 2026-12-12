import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { createApiClient } from "../lib/api-client";
import { createNotificationInvalidator } from "../lib/notification-cache";
import { fetchNotifications, fetchUnreadCount, isNotificationPage, markAllNotificationsRead, markNotificationRead, uniqueNotifications } from "../lib/notifications";
import { queryKeys } from "../lib/query-keys";

const id = "11111111-1111-4111-8111-111111111111";
const notification = { id, type: "follow", postId: null, replyId: null, isRead: false, createdAt: "2026-12-01T00:00:00Z", actor: { id, username: "alice", displayName: "Alice", avatarUrl: null } };
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>((done) => { resolve = done; }); return { promise, resolve }; }

test("notification API constructs requests and validates responses", async () => {
  const calls: { path: string; method?: string }[] = [];
  const api = { request: async (path: string, validate: (value: unknown) => boolean, options?: { method?: string }) => {
    calls.push({ path, method: options?.method });
    const result = path.includes("unread-count") ? { count: 2 } : options?.method === "PATCH" ? { ok: true } : { items: [notification], nextCursor: null };
    assert.equal(validate(result), true); assert.equal(validate({ invalid: true }), false); return result;
  } } as unknown as ReturnType<typeof createApiClient>;
  const signal = new AbortController().signal;
  await fetchNotifications(api, "unread", "x+y/=", signal); await fetchUnreadCount(api, signal);
  await markNotificationRead(api, id); await markAllNotificationsRead(api);
  assert.deepEqual(calls, [{ path: "/api/notifications?filter=unread&cursor=x%2By%2F%3D", method: undefined }, { path: "/api/notifications/unread-count", method: undefined }, { path: `/api/notifications/${id}/read`, method: "PATCH" }, { path: "/api/notifications/read-all", method: "PATCH" }]);
  assert.equal(isNotificationPage({ items: [{ ...notification, replyId: id }], nextCursor: null }), false);
  assert.equal(isNotificationPage({ items: [notification], nextCursor: "next" }), true);
});

test("notification keys are viewer scoped and duplicate page items are removed", () => {
  assert.notDeepEqual(queryKeys.notificationList("a", "all"), queryKeys.notificationList("b", "all"));
  assert.notDeepEqual(queryKeys.notificationList("a", "all"), queryKeys.notificationList("a", "unread"));
  assert.notDeepEqual(queryKeys.notificationCount("a"), queryKeys.notificationCount("b"));
  assert.equal(uniqueNotifications([{ items: [notification as never], nextCursor: "next" }, { items: [notification as never], nextCursor: null }]).length, 1);
});

test("invalidation cancels an in-flight request and refetches; inactive leases cannot refresh", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let active = true; const lease = { isActive: () => active }; const first = deferred<string>(); let calls = 0;
  const observer = new QueryObserver(client, { queryKey: queryKeys.notificationCount("a"), queryFn: () => ++calls === 1 ? first.promise : Promise.resolve("fresh") });
  const unsubscribe = observer.subscribe(() => {}); await Promise.resolve();
  const invalidate = createNotificationInvalidator(client, "a", lease); assert.equal(invalidate, createNotificationInvalidator(client, "a", lease));
  invalidate(); invalidate(); await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(calls, 2); first.resolve("stale"); await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(client.getQueryData(queryKeys.notificationCount("a")), "fresh");
  assert.equal(client.getQueryData(queryKeys.notificationCount("b")), undefined);
  active = false; invalidate(); await Promise.resolve(); assert.equal(calls, 2);
  unsubscribe(); client.clear();
});
