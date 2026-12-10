import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { ApiPaginated, Post, ProfileResponse, Reply, SocialListItem } from "@twitter-clone/shared";
import { queryKeys } from "./query-keys";
import { likeMutationKey } from "./like-cache";

// Call only inside the originating session's effects.commit.
export function applyProfileUpdate(cache: QueryClient, router: { replace: (path: string) => void; refresh: () => void }, original: ProfileResponse, updated: ProfileResponse) {
  const oldKey = queryKeys.profile(original.id, original.username);
  const newKey = queryKeys.profile(original.id, updated.username);
  cache.setQueryData(newKey, updated);
  if (original.username !== updated.username) cache.removeQueries({ queryKey: oldKey, exact: true });
  const author = { username: updated.username, displayName: updated.displayName, avatarUrl: updated.avatarUrl };
  const viewer = original.id;
  const postKeys = [queryKeys.feed(viewer), ["user", viewer, "posts"]];
  const updatePost = (post: Post) => post.author.id === viewer ? { ...post, author: { ...post.author, ...author } } : post;
  const defer = cache.isMutating({ mutationKey: likeMutationKey(viewer), exact: true }) > 0;
  for (const queryKey of postKeys) {
    void cache.cancelQueries({ queryKey });
    cache.setQueriesData<InfiniteData<ApiPaginated<Post>["data"]>>({ queryKey }, (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(updatePost) })) }));
    void cache.invalidateQueries({ queryKey, refetchType: defer ? "none" : "active" });
  }
  const detailKey = ["user", viewer, "post"];
  void cache.cancelQueries({ queryKey: detailKey });
  cache.setQueriesData<Post>({ queryKey: detailKey }, (post) => post && updatePost(post));
  void cache.invalidateQueries({ queryKey: detailKey, refetchType: defer ? "none" : "active" });
  const replyKey = ["user", viewer, "replies"];
  void cache.cancelQueries({ queryKey: replyKey });
  cache.setQueriesData<InfiniteData<ApiPaginated<Reply>["data"]>>({ queryKey: replyKey }, (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map((reply) => reply.author.id === viewer ? { ...reply, author: { ...reply.author, ...author } } : reply) })) }));
  void cache.invalidateQueries({ queryKey: replyKey });
  for (const type of ["followers", "following"]) {
    const queryKey = ["user", viewer, type];
    void cache.cancelQueries({ queryKey });
    cache.setQueriesData<InfiniteData<ApiPaginated<SocialListItem>["data"]>>({ queryKey }, (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map((person) => person.id === viewer ? { ...person, ...author } : person) })) }));
    void cache.invalidateQueries({ queryKey });
  }
  void cache.invalidateQueries({ queryKey: newKey, exact: true });
  if (original.username !== updated.username) router.replace(`/profile/${encodeURIComponent(updated.username)}`);
  router.refresh();
}
