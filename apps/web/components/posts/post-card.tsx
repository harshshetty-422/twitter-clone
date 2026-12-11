"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Post } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deletePost, fetchLikeState, setLike } from "@/lib/posts";
import { cancelLikeQueries, invalidateLikeQueries, likeMutationKey, updateLikeCaches } from "@/lib/like-cache";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import { reconcileFeed, removeFeedPost } from "@/lib/feed-cache";
import type { LikeState } from "@twitter-clone/shared";

const activeLikes = new WeakMap<object, Set<string>>();
type LikeContext = { original: LikeState; recoveryFailed: boolean };

function RelativeTime({ value }: { value: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const start = setTimeout(() => setNow(Date.now()), 0); const timer = setInterval(() => setNow(Date.now()), 60000); return () => { clearTimeout(start); clearInterval(timer); }; }, []);
  const date = new Date(value); const seconds = now === null ? null : Math.max(0, Math.floor((now - date.getTime()) / 1000));
  const label = seconds === null ? "" : seconds < 60 ? "now" : seconds < 3600 ? `${Math.floor(seconds / 60)}m` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h` : seconds < 604800 ? `${Math.floor(seconds / 86400)}d` : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return <time className="text-sm text-muted-foreground" dateTime={value} title={value}>{label || "·"}</time>;
}

export function PostCard({ post, viewerId }: { post: Post; viewerId: string }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const lease = session ?? { isActive: () => false };
  const likeCountId = useId();
  const [open, setOpen] = useState(false); const [error, setError] = useState(false); const busy = useRef(false); const actionsRef = useRef<HTMLButtonElement>(null);
  const [likeOverride, setLikeOverride] = useState<LikeState | null>(null); const [likeError, setLikeError] = useState("");
  const [likeLocked, setLikeLocked] = useState(false);
  const like = useMutation(sessionMutationOptions<LikeState, Error, boolean, LikeContext>(lease, {
    retry: false, mutationKey: likeMutationKey(viewerId), mutationFn: (desired) => { if (!session || session.userId !== viewerId) throw new Error("Session unavailable"); return setLike(session.api, post.id, desired); },
  }, {
    onMutate: (effects, desired) => {
      const original = { likeCount: post.likeCount, isLiked: post.isLiked };
      effects.commit(() => { const next = { isLiked: desired, likeCount: Math.max(0, original.likeCount + (desired ? 1 : -1)) }; cancelLikeQueries(cache, viewerId); updateLikeCaches(cache, viewerId, post.id, next); setLikeOverride(next); return undefined; });
      return { original, recoveryFailed: false };
    },
    onSuccess: (effects, actual) => { effects.commit(() => { cancelLikeQueries(cache, viewerId); updateLikeCaches(cache, viewerId, post.id, actual); setLikeOverride(null); setLikeError(""); return undefined; }); },
    onError: async (effects, _error, _desired, context) => {
      effects.commit(() => { cancelLikeQueries(cache, viewerId); if (context) { updateLikeCaches(cache, viewerId, post.id, context.original); setLikeOverride(context.original); } setLikeError("Checking like status…"); return undefined; });
      if (!session) return;
      try {
        const actual = await fetchLikeState(session.api, post.id);
        effects.commit(() => { cancelLikeQueries(cache, viewerId); updateLikeCaches(cache, viewerId, post.id, actual); setLikeOverride(null); setLikeError("Like status refreshed."); return undefined; });
      } catch { effects.commit(() => { if (context) context.recoveryFailed = true; setLikeLocked(true); setLikeError("Could not confirm like status. Reload to try again."); return undefined; }); }
    },
    onSettled: (effects, _data, _error, _desired, context) => { effects.commit(() => { if (!context?.recoveryFailed) activeLikes.get(cache)?.delete(post.id); invalidateLikeQueries(cache, viewerId); return undefined; }); },
  }));
  function toggleLike() {
    if (!session || !session.isActive() || session.userId !== viewerId || like.isPending || likeLocked) return;
    let active = activeLikes.get(cache); if (!active) { active = new Set(); activeLikes.set(cache, active); }
    // Serializing likes per query client prevents one reconciliation from overwriting another optimistic like.
    if (active.size > 0) return;
    active.add(post.id); like.mutate(!(likeOverride ?? post).isLiked);
  }
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const mutation = useMutation(sessionMutationOptions<undefined, Error, string, unknown>(lease, { retry: false, mutationFn: (id) => {
    if (!session || session.userId !== viewerId || post.author.id !== viewerId) throw new Error("Session unavailable");
    return deletePost(session.api, id);
  } }));
  function remove() {
    if (!session || !session.isActive() || busy.current) return;
    busy.current = true; setError(false);
    mutation.mutate(post.id, sessionMutationCallbacks<undefined, Error, string, unknown>(lease, {
      onSuccess: (effects) => { effects.commit(() => { busy.current = false; setOpen(false); void cache.cancelQueries({ queryKey: queryKeys.feed(viewerId), exact: true }); removeFeedPost(cache, viewerId, post.id); reconcileFeed(cache, viewerId); void cache.invalidateQueries({ queryKey: queryKeys.posts(viewerId, post.author.id) }); void cache.invalidateQueries({ queryKey: queryKeys.post(viewerId, post.id) }); return undefined; }); },
      onError: (effects) => { effects.commit(() => { busy.current = false; setError(true); return undefined; }); },
    }));
  }
  return <article className="flex gap-3 border-b border-border px-page-gutter py-4 motion-safe:transition-colors hover:bg-interaction-hover/30 sm:px-page-gutter-md">
    <Avatar name={post.author.displayName} src={post.author.avatarUrl ?? undefined} />
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-1.5"><Link className="break-words font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href={`/profile/${encodeURIComponent(post.author.username)}`}>{post.author.displayName}</Link><span className="break-all text-sm text-muted-foreground">@{post.author.username}</span><span aria-hidden="true" className="text-muted-foreground">·</span><RelativeTime value={post.createdAt} /></div><Link href={`/post/${post.id}`} className="mt-1 block whitespace-pre-wrap break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus">{post.content}</Link>{post.image && (failedImageUrl === post.image.url ? <p role="status" className="mt-3 rounded-lg border border-border p-4 text-sm text-muted-foreground">Image unavailable</p> : <Link href={`/post/${post.id}`} className="mt-3 block overflow-hidden rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><img src={post.image.url} alt={post.image.altText ?? "Post image"} loading="lazy" onError={() => setFailedImageUrl(post.image!.url)} className="max-h-[32rem] w-full object-contain" /></Link>)}<Link href={`/post/${post.id}#reply-composer`} aria-label={`Reply to post, ${post.replyCount} replies`} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-pill px-2 text-sm text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.5-.7L4 21l1.5-4A8.5 8.5 0 1 1 21 11.5Z" /></svg><span>{post.replyCount}</span></Link><button type="button" onClick={toggleLike} disabled={!session || like.isPending || likeLocked} aria-pressed={(likeOverride ?? post).isLiked} aria-label={(likeOverride ?? post).isLiked ? "Unlike post" : "Like post"} aria-describedby={likeCountId} className={`mt-3 inline-flex min-h-10 items-center gap-2 rounded-pill px-2 text-sm hover:bg-like/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus disabled:opacity-60 ${(likeOverride ?? post).isLiked ? "text-like" : "text-muted-foreground hover:text-like"}`}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill={(likeOverride ?? post).isLiked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" /></svg><span id={likeCountId}>{(likeOverride ?? post).likeCount}<span className="sr-only"> likes</span></span></button>{likeError && <p role="status" className="text-sm text-muted-foreground">{likeError}</p>}</div>
    {viewerId === post.author.id && <><DropdownMenu><DropdownMenuTrigger asChild><Button ref={actionsRef} variant="ghost" size="icon" className="-mt-2 size-9 text-muted-foreground hover:bg-primary/10 hover:text-primary" aria-label="More"><span aria-hidden="true" className="text-xl leading-none">···</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem variant="destructive" onSelect={() => setOpen(true)}>Delete post</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) { setOpen(next); if (!next) setError(false); } }}><DialogContent showCloseButton={!mutation.isPending} onCloseAutoFocus={(event) => { event.preventDefault(); actionsRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (mutation.isPending) event.preventDefault(); }} onInteractOutside={(event) => { if (mutation.isPending) event.preventDefault(); }}><DialogHeader><DialogTitle>Delete post?</DialogTitle><DialogDescription>This cannot be undone.</DialogDescription></DialogHeader>{error && <p role="alert" className="text-destructive">Could not confirm deletion. Refresh the list and try again.</p>}<DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" disabled={mutation.isPending} onClick={remove}>{mutation.isPending ? "Deleting…" : "Delete post"}</Button></DialogFooter></DialogContent></Dialog></>}
  </article>;
}
