import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { updateFollowCaches } from "../lib/social-cache";
import { queryKeys } from "../lib/query-keys";

test("follow cache updates and rolls back viewer counts and list indicators", () => {
  const cache = new QueryClient(); const viewer = "viewer"; const target = "target";
  const own = { id: viewer, followingCount: 2, followerCount: 0, isFollowing: false };
  const other = { id: target, followingCount: 0, followerCount: 4, isFollowing: false };
  cache.setQueryData(queryKeys.profile(viewer, "own"), own);
  cache.setQueryData(queryKeys.profile(viewer, "other"), other);
  cache.setQueryData(queryKeys.followers(viewer, target), { pages: [{ items: [{ id: target, isFollowing: false, followsYou: true }], nextCursor: null }], pageParams: [null] });
  updateFollowCaches(cache, viewer, target, true);
  assert.equal(cache.getQueryData<typeof own>(queryKeys.profile(viewer, "own"))?.followingCount, 3);
  assert.equal(cache.getQueryData<typeof other>(queryKeys.profile(viewer, "other"))?.followerCount, 5);
  assert.equal(cache.getQueryData<{ pages: { items: { isFollowing: boolean; followsYou: boolean }[] }[] }>(queryKeys.followers(viewer, target))?.pages[0]?.items[0]?.isFollowing, true);
  updateFollowCaches(cache, viewer, target, false);
  assert.deepEqual(cache.getQueryData(queryKeys.profile(viewer, "own")), own);
  assert.deepEqual(cache.getQueryData(queryKeys.profile(viewer, "other")), other);
});
