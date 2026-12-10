"use client";

import { useCallback, useEffect, useRef } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { fetchFeed } from "@/lib/posts";
import { queryKeys } from "@/lib/query-keys";
import { postFocusRefetch } from "@/lib/like-cache";
import { PostCard } from "./post-card";
import { PostsLoading } from "./post-skeleton";

export function HomeFeed() {
  const session = usePrivateSession();
  const cache = useQueryClient();
  const viewerId = session?.userId ?? "";
  const enabled = !!session && session.isActive();
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const query = useInfiniteQuery({ queryKey: queryKeys.feed(viewerId), enabled,
    refetchOnWindowFocus: () => postFocusRefetch(cache, viewerId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      if (!session || session.userId !== viewerId || !session.isActive()) throw new Error("Session unavailable");
      return fetchFeed(session.api, pageParam, signal);
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const { hasNextPage, isFetching, fetchNextPage } = query;
  const loadMore = useCallback(() => {
    if (!session || !session.isActive() || !hasNextPage || isFetching || busy.current) return;
    busy.current = true;
    void fetchNextPage({ cancelRefetch: false }).finally(() => { busy.current = false; });
  }, [session, hasNextPage, isFetching, fetchNextPage]);
  useEffect(() => {
    const target = sentinel.current;
    if (!target || typeof IntersectionObserver === "undefined" || !enabled || !query.hasNextPage || query.isError || query.isFetching) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) loadMore(); }, { rootMargin: "200px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [enabled, query.hasNextPage, query.isError, query.isFetching, loadMore]);
  if (!enabled) return <p role="alert" className="p-4">Session unavailable.</p>;
  if (query.isPending) return <PostsLoading />;
  if (!query.data) return <div role="alert" className="space-y-2 p-4"><p>Could not load your feed.</p><Button variant="outline" onClick={() => { void query.refetch(); }}>Try again</Button></div>;
  const seen = new Set<string>();
  const posts = query.data.pages.flatMap((page) => page.items).filter((post) => { if (seen.has(post.id)) return false; seen.add(post.id); return true; });
  return <section aria-label="Home feed">
    {posts.length === 0 && !query.isError && <p className="p-6 text-muted-foreground">No posts yet. Your posts and posts from people you follow will appear here.</p>}
    {posts.map((post) => <PostCard key={post.id} post={post} viewerId={viewerId} />)}
    {query.isError && <div role="alert" className="space-y-2 p-4"><p>Could not load your feed. Please try again.</p><Button variant="outline" onClick={() => { if (query.isFetchNextPageError) loadMore(); else void query.refetch(); }}>Try again</Button></div>}
    {query.isFetchingNextPage && <p role="status" className="p-4 text-muted-foreground">Loading more posts…</p>}
    {query.hasNextPage && !query.isError && <div className="p-4"><Button variant="outline" disabled={query.isFetching} onClick={loadMore}>Load more</Button><div ref={sentinel} aria-hidden="true" /></div>}
    {!query.hasNextPage && posts.length > 0 && !query.isError && <p className="p-4 text-center text-sm text-muted-foreground">You’re all caught up.</p>}
  </section>;
}
