"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { fetchPosts } from "@/lib/posts";
import { queryKeys } from "@/lib/query-keys";
import { postFocusRefetch } from "@/lib/like-cache";
import { PostCard } from "./post-card";
import { PostsLoading } from "./post-skeleton";

export function ProfilePosts({ viewerId, profileId, username }: { viewerId: string; profileId: string; username: string }) {
  const session = usePrivateSession();
  const cache = useQueryClient();
  const query = useInfiniteQuery({ queryKey: [...queryKeys.posts(viewerId, profileId), username], initialPageParam: null as string | null,
    refetchOnWindowFocus: () => postFocusRefetch(cache, viewerId),
    enabled: !!session && session.userId === viewerId && session.isActive(),
    queryFn: ({ pageParam, signal }) => { if (!session || session.userId !== viewerId || !session.isActive()) throw new Error("Session unavailable"); return fetchPosts(session.api, username, pageParam, signal); },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  if (!session || session.userId !== viewerId || !session.isActive()) return <p role="alert" className="p-4">Session unavailable.</p>;
  if (query.isPending) return <PostsLoading />;
  if (!query.data) return <div role="alert" className="space-y-2 p-4"><p>Could not load posts.</p><Button variant="outline" onClick={() => { void query.refetch(); }}>Try again</Button></div>;
  const seen = new Set<string>(); const posts = query.data.pages.flatMap((page) => page.items).filter((post) => { if (seen.has(post.id)) return false; seen.add(post.id); return true; });
  return <div>{posts.length === 0 && <p className="p-4 text-muted-foreground">No posts yet.</p>}{posts.map((post) => <PostCard key={post.id} post={post} viewerId={viewerId} />)}
    {query.isError && <div role="alert" className="space-y-2 p-4"><p>Could not load posts. Please try again.</p><Button variant="outline" onClick={() => { if (query.isFetchNextPageError) void query.fetchNextPage(); else void query.refetch(); }}>Try again</Button></div>}
    {query.hasNextPage && !query.isError && <div className="p-4"><Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => { void query.fetchNextPage(); }}>{query.isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>}
  </div>;
}
