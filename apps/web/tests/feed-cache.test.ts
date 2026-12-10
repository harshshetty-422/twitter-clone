import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import type { Post } from "@twitter-clone/shared";
import { insertConfirmedFeedPost, reconcileFeed, removeFeedPost } from "../lib/feed-cache";
import { queryKeys } from "../lib/query-keys";

test("feed cache preserves chronological microsecond order, cursors and viewer isolation", () => {
  const client = new QueryClient(); const viewer = "viewer"; const other = "other";
  const post = (id: string, createdAt: string): Post => ({ id, createdAt, content: id, likeCount: 0, isLiked: false, replyCount: 0, author: { id: viewer, username: "alice", displayName: "Alice", avatarUrl: null } });
  const pages = { pages: [{ items: [post("b", "2026-01-01T00:00:00.123456Z")], nextCursor: "opaque-1" }, { items: [post("a", "2025-12-31T19:00:00.123455-05:00")], nextCursor: "opaque-2" }], pageParams: [null, "opaque-1"] };
  client.setQueryData(queryKeys.feed(viewer), pages); client.setQueryData(queryKeys.feed(other), pages);
  const inserted = post("c", "2026-01-01T05:30:00.123456+05:30");
  insertConfirmedFeedPost(client, viewer, inserted); insertConfirmedFeedPost(client, viewer, inserted);
  const updated = client.getQueryData<InfiniteData<{ items: Post[]; nextCursor: string | null }>>(queryKeys.feed(viewer))!;
  assert.deepEqual(updated.pages.map((page) => page.items.map((item) => item.id)), [["c", "b"], ["a"]]);
  assert.deepEqual(updated.pageParams, [null, "opaque-1"]); assert.deepEqual(updated.pages.map((page) => page.nextCursor), ["opaque-1", "opaque-2"]);
  insertConfirmedFeedPost(client, viewer, post("old", "2020-01-01T00:00:00Z"));
  assert.equal(client.getQueryData(queryKeys.feed(viewer)), updated);
  removeFeedPost(client, viewer, "a");
  assert.deepEqual(client.getQueryData<InfiniteData<{ items: Post[]; nextCursor: string | null }>>(queryKeys.feed(viewer))?.pages.map((page) => page.items.map((item) => item.id)), [["c", "b"], []]);
  assert.deepEqual(client.getQueryData(queryKeys.feed(other)), pages);
  client.clear();
});

test("reconciliation cancels an older in-flight fetch before it can overwrite the feed", async () => {
  const client = new QueryClient(); const key = queryKeys.feed("viewer");
  const initial: { pages: { items: Post[]; nextCursor: string | null }[]; pageParams: null[] } = { pages: [{ items: [], nextCursor: null }], pageParams: [null] };
  client.setQueryData(key, initial);
  let resolve!: (value: typeof initial) => void;
  const pending = client.fetchQuery({ queryKey: key, queryFn: () => new Promise((done) => { resolve = done; }), staleTime: 0 }).catch(() => undefined);
  reconcileFeed(client, "viewer");
  resolve({ pages: [{ items: [], nextCursor: "stale" }], pageParams: [null] });
  await pending;
  assert.deepEqual(client.getQueryData(key), initial);
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
  client.clear();
});
