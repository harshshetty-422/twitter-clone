"use client";

import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { SocialListItem } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchProfile } from "@/lib/profile";
import { queryKeys } from "@/lib/query-keys";
import { fetchSocialPage } from "@/lib/social";
import { FollowButton } from "./follow-button";
import { ProfileProblem } from "./profile-view";

type Direction = "followers" | "following";
export function SocialListEmpty({ direction }: { direction: Direction }) { return <p className="p-6 text-muted-foreground">{direction === "followers" ? "No followers yet." : "Not following anyone yet."}</p>; }
export function SocialListError({ onRetry }: { onRetry: () => void }) { return <div role="alert" className="space-y-2 p-4"><p>Could not load people.</p><Button variant="outline" onClick={onRetry}>Try again</Button></div>; }
export function SocialUserRow({ item, viewerId }: { item: SocialListItem; viewerId: string }) {
  return <article className="flex gap-3 border-b border-border px-page-gutter py-4 sm:px-page-gutter-md"><Link href={`/profile/${encodeURIComponent(item.username)}`} aria-label={`${item.displayName}'s profile`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><Avatar name={item.displayName} src={item.avatarUrl ?? undefined} /></Link><div className="min-w-0 flex-1"><Link href={`/profile/${encodeURIComponent(item.username)}`} className="break-words font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus">{item.displayName}</Link><div className="flex flex-wrap items-center gap-2"><span className="break-all text-muted-foreground">@{item.username}</span>{item.followsYou && <Badge variant="secondary">Follows you</Badge>}</div></div><FollowButton viewerId={viewerId} targetId={item.id} username={item.username} isFollowing={item.isFollowing} /></article>;
}
export function SocialListLoading() {
  return <main id="main-content" tabIndex={-1}><div role="status" aria-label="Loading people"><div className="flex h-16 items-center gap-5 px-page-gutter"><Skeleton className="size-10 rounded-full" /><div><Skeleton className="h-5 w-36" /><Skeleton className="mt-1 h-4 w-24" /></div></div><div className="flex h-14 gap-8 px-page-gutter"><Skeleton className="h-10 w-24" /><Skeleton className="h-10 w-24" /></div>{[0, 1, 2].map((i) => <div key={i} className="flex gap-3 border-t border-border p-4"><Skeleton className="size-10 rounded-full" /><div className="flex-1"><Skeleton className="h-5 w-32" /><Skeleton className="mt-1 h-4 w-24" /></div><Skeleton className="h-10 w-28 rounded-pill" /></div>)}</div></main>;
}
export function SocialList({ viewerId, username, direction }: { viewerId: string; username: string; direction: Direction }) {
  const session = usePrivateSession();
  const enabled = !!session && session.userId === viewerId && session.isActive();
  const profile = useQuery({ queryKey: queryKeys.profile(viewerId, username), enabled, queryFn: ({ signal }) => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return fetchProfile(session.api, username, signal); } });
  const list = useInfiniteQuery({ queryKey: [...(direction === "followers" ? queryKeys.followers(viewerId, profile.data?.id ?? "") : queryKeys.following(viewerId, profile.data?.id ?? "")), username], enabled: enabled && !!profile.data,
    initialPageParam: null as string | null, queryFn: ({ pageParam, signal }) => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return fetchSocialPage(session.api, username, direction, pageParam, signal); }, getNextPageParam: (page) => page.nextCursor ?? undefined });
  if (!enabled) return <ProfileProblem />;
  if (profile.isPending || (profile.data && list.isPending)) return <SocialListLoading />;
  if (!profile.data || profile.isError) return <ProfileProblem onRetry={() => { void profile.refetch(); }} />;
  const seen = new Set<string>();
  const items = list.data?.pages.flatMap((page) => page.items).filter((item) => { if (seen.has(item.id)) return false; seen.add(item.id); return true; }) ?? [];
  const base = `/profile/${encodeURIComponent(profile.data.username)}`;
  return <main id="main-content" tabIndex={-1} className="min-h-screen outline-none"><header className="flex min-h-16 items-center gap-5 px-page-gutter"><Link href={base} aria-label="Back to profile" className="rounded-pill p-2 hover:bg-interaction-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus">←</Link><div className="min-w-0"><h1 className="truncate text-xl font-bold">{profile.data.displayName}</h1><p className="text-sm text-muted-foreground">@{profile.data.username}</p></div></header>
    <nav aria-label="Connections" className="flex border-b border-border">{(["followers", "following"] as const).map((tab) => <Link key={tab} href={`${base}/${tab}`} aria-current={direction === tab ? "page" : undefined} className="flex flex-1 justify-center hover:bg-interaction-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><span className={`border-b-4 px-1 py-4 font-bold ${direction === tab ? "border-primary" : "border-transparent text-muted-foreground"}`}>{tab === "followers" ? "Followers" : "Following"}</span></Link>)}</nav>
    {list.data && items.length === 0 && <SocialListEmpty direction={direction} />}
    {items.map((item) => <SocialUserRow key={item.id} item={item} viewerId={viewerId} />)}
    {list.isError && <SocialListError onRetry={() => { if (list.isFetchNextPageError) void list.fetchNextPage(); else void list.refetch(); }} />}
    {list.hasNextPage && !list.isError && <div className="p-4"><Button variant="outline" loading={list.isFetchingNextPage} onClick={() => { void list.fetchNextPage(); }}>Load more</Button></div>}
  </main>;
}
