import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { ApiPaginated, Post } from "@twitter-clone/shared";
import { queryKeys } from "./query-keys";

type Feed = InfiniteData<ApiPaginated<Post>["data"], string | null>;

// Compare full microseconds, including offsets; never derive or alter a cursor.
function microseconds(value: string): bigint | null {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return null;
  const seconds = Date.parse(`${match[1]}${match[3]}`);
  return Number.isFinite(seconds) ? BigInt(seconds) * BigInt(1000) + BigInt((match[2] ?? "").padEnd(6, "0")) : null;
}

// Only called inside the originating session's synchronous effects.commit.
export function insertConfirmedFeedPost(cache: QueryClient, viewerId: string, post: Post) {
  if (post.author.id !== viewerId) return;
  cache.setQueryData<Feed>(queryKeys.feed(viewerId), (data) => {
    if (!data?.pages.length || data.pages.some((page) => page.items.some((item) => item.id === post.id))) return data;
    const time = microseconds(post.createdAt);
    if (time === null) return data;
    for (let p = 0; p < data.pages.length; p++) {
      const page = data.pages[p]!;
      for (let i = 0; i < page.items.length; i++) {
        const other = page.items[i]!; const otherTime = microseconds(other.createdAt);
        if (otherTime === null) return data;
        if (time > otherTime || (time === otherTime && post.id.toLowerCase() > other.id.toLowerCase())) {
          return { ...data, pages: data.pages.map((entry, index) => index === p ? { ...entry, items: [...entry.items.slice(0, i), post, ...entry.items.slice(i)] } : entry) };
        }
      }
    }
    // Only append when the cached range reaches the end of the feed.
    const last = data.pages[data.pages.length - 1]!;
    if (last.nextCursor !== null) return data;
    return { ...data, pages: data.pages.map((entry, index) => index === data.pages.length - 1 ? { ...entry, items: [...entry.items, post] } : entry) };
  });
}

export function removeFeedPost(cache: QueryClient, viewerId: string, postId: string) {
  cache.setQueryData<Feed>(queryKeys.feed(viewerId), (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter((post) => post.id !== postId) })) }));
}

export function reconcileFeed(cache: QueryClient, viewerId: string) {
  const queryKey = queryKeys.feed(viewerId);
  // Cancellation is initiated before local edits or invalidation, preventing stale fetches from winning.
  void cache.cancelQueries({ queryKey, exact: true });
  void cache.invalidateQueries({ queryKey, exact: true });
}
