import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { ApiPaginated, LikeState, Post } from "@twitter-clone/shared";
import { queryKeys } from "./query-keys";

type Page = ApiPaginated<Post>["data"];
export const likeMutationKey = (viewerId: string) => ["user", viewerId, "like-mutation"] as const;
// Fresh post data must still reconcile after returning from another tab. A pending
// optimistic like will invalidate these queries itself after it settles.
export function postFocusRefetch(cache: QueryClient, viewerId: string): false | "always" {
  return cache.isMutating({ mutationKey: likeMutationKey(viewerId), exact: true }) ? false : "always";
}
export function cancelLikeQueries(cache: QueryClient, viewerId: string) {
  void cache.cancelQueries({ queryKey: queryKeys.feed(viewerId) });
  void cache.cancelQueries({ queryKey: ["user", viewerId, "posts"] });
  void cache.cancelQueries({ queryKey: ["user", viewerId, "post"] });
}
export function updateLikeCaches(cache: QueryClient, viewerId: string, postId: string, state: LikeState) {
  cache.setQueryData<Post>(queryKeys.post(viewerId, postId), (post) => post && ({ ...post, ...state }));
  for (const queryKey of [queryKeys.feed(viewerId), ["user", viewerId, "posts"]]) {
    cache.setQueriesData<InfiniteData<Page>>({ queryKey }, (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map((post) => post.id === postId ? { ...post, ...state } : post) })) }));
  }
}
export function invalidateLikeQueries(cache: QueryClient, viewerId: string) {
  cancelLikeQueries(cache, viewerId);
  void cache.invalidateQueries({ queryKey: queryKeys.feed(viewerId) });
  void cache.invalidateQueries({ queryKey: ["user", viewerId, "posts"] });
  void cache.invalidateQueries({ queryKey: ["user", viewerId, "post"] });
}
