import assert from "node:assert/strict";
import test from "node:test";
import { ApiClientError } from "../lib/api-client";
import { createQueryClient, shouldRetryQuery } from "../lib/query-client";
import { queryKeys } from "../lib/query-keys";

test("query defaults isolate clients and retry only transient API failures", async () => {
  const first = createQueryClient(); const second = createQueryClient();
  const options = first.getDefaultOptions();
  assert.equal(options.queries?.staleTime, 30_000); assert.equal(options.queries?.gcTime, 300_000);
  assert.equal(options.queries?.refetchOnWindowFocus, true); assert.equal(options.queries?.refetchOnReconnect, true);
  assert.equal(options.mutations?.retry, false);
  const key = queryKeys.feed("user-a"); first.setQueryData(key, "private");
  assert.equal(second.getQueryData(key), undefined);
  for (const error of [new ApiClientError("INTERNAL_ERROR", 500, ""), new ApiClientError("SERVICE_UNAVAILABLE", 503, "")]) {
    assert.equal(shouldRetryQuery(0, error), true); assert.equal(shouldRetryQuery(1, error), false);
  }
  for (const error of [new ApiClientError("NETWORK_ERROR", null, ""), new ApiClientError("AUTH_REQUIRED", 401, ""), new ApiClientError("UNAUTHORIZED", 401, ""), new ApiClientError("FORBIDDEN", 403, ""), new ApiClientError("VALIDATION_ERROR", 400, ""), new ApiClientError("RATE_LIMITED", 429, ""), new ApiClientError("CANCELLED", null, ""), new ApiClientError("INVALID_RESPONSE", 500, ""), new Error("unknown")]) assert.equal(shouldRetryQuery(0, error), false);
  let attempts = 0;
  const result = await first.fetchQuery({ queryKey: ["test"], retryDelay: 0, queryFn: async () => { if (++attempts === 1) throw new ApiClientError("SERVICE_UNAVAILABLE", 503, ""); return "ok"; } });
  assert.equal(result, "ok"); assert.equal(attempts, 2);
  first.clear(); second.clear();
});

test("private query keys contain the caller identity", () => {
  const make = (user: string) => [queryKeys.profile(user, "profile"), queryKeys.posts(user, "profile"), queryKeys.post(user, "post"), queryKeys.feed(user), queryKeys.likes(user, "post"), queryKeys.replies(user, "post"), queryKeys.followers(user, "profile"), queryKeys.following(user, "profile"), queryKeys.notifications(user)];
  const a = make("user-a"); const b = make("user-b");
  for (let i = 0; i < a.length; i++) { assert.equal(a[i]?.[1], "user-a"); assert.equal(b[i]?.[1], "user-b"); assert.notDeepEqual(a[i], b[i]); }
  assert.deepEqual(queryKeys.feed("user-a"), queryKeys.feed("user-a"));
});
