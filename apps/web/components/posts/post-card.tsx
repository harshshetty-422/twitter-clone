"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Post } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deletePost } from "@/lib/posts";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import { reconcileFeed, removeFeedPost } from "@/lib/feed-cache";

function RelativeTime({ value }: { value: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const start = setTimeout(() => setNow(Date.now()), 0); const timer = setInterval(() => setNow(Date.now()), 60000); return () => { clearTimeout(start); clearInterval(timer); }; }, []);
  const date = new Date(value); const seconds = now === null ? null : Math.max(0, Math.floor((now - date.getTime()) / 1000));
  const label = seconds === null ? "" : seconds < 60 ? "now" : seconds < 3600 ? `${Math.floor(seconds / 60)}m` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h` : seconds < 604800 ? `${Math.floor(seconds / 86400)}d` : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return <time className="text-sm text-muted-foreground" dateTime={value} title={value}>{label || "·"}</time>;
}

export function PostCard({ post, viewerId }: { post: Post; viewerId: string }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const lease = session ?? { isActive: () => false };
  const [open, setOpen] = useState(false); const [error, setError] = useState(false); const busy = useRef(false); const actionsRef = useRef<HTMLButtonElement>(null);
  const mutation = useMutation(sessionMutationOptions<undefined, Error, string, unknown>(lease, { retry: false, mutationFn: (id) => {
    if (!session || session.userId !== viewerId || post.author.id !== viewerId) throw new Error("Session unavailable");
    return deletePost(session.api, id);
  } }));
  function remove() {
    if (!session || !session.isActive() || busy.current) return;
    busy.current = true; setError(false);
    mutation.mutate(post.id, sessionMutationCallbacks<undefined, Error, string, unknown>(lease, {
      onSuccess: (effects) => { effects.commit(() => { busy.current = false; setOpen(false); void cache.cancelQueries({ queryKey: queryKeys.feed(viewerId), exact: true }); removeFeedPost(cache, viewerId, post.id); reconcileFeed(cache, viewerId); void cache.invalidateQueries({ queryKey: queryKeys.posts(viewerId, post.author.id) }); return undefined; }); },
      onError: (effects) => { effects.commit(() => { busy.current = false; setError(true); return undefined; }); },
    }));
  }
  return <article className="flex gap-3 border-t border-border px-page-gutter py-4 sm:px-page-gutter-md">
    <Avatar name={post.author.displayName} src={post.author.avatarUrl ?? undefined} />
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-1.5"><Link className="break-words font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href={`/profile/${encodeURIComponent(post.author.username)}`}>{post.author.displayName}</Link><span className="break-all text-sm text-muted-foreground">@{post.author.username}</span><span aria-hidden="true" className="text-muted-foreground">·</span><RelativeTime value={post.createdAt} /></div><p className="mt-1 whitespace-pre-wrap break-words">{post.content}</p></div>
    {viewerId === post.author.id && <><DropdownMenu><DropdownMenuTrigger asChild><Button ref={actionsRef} variant="ghost" size="icon" className="-mt-2 size-9 text-muted-foreground" aria-label="Post actions"><span aria-hidden="true" className="text-xl leading-none">···</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem variant="destructive" onSelect={() => setOpen(true)}>Delete post</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) { setOpen(next); if (!next) setError(false); } }}><DialogContent showCloseButton={!mutation.isPending} onCloseAutoFocus={(event) => { event.preventDefault(); actionsRef.current?.focus(); }} onEscapeKeyDown={(event) => { if (mutation.isPending) event.preventDefault(); }} onInteractOutside={(event) => { if (mutation.isPending) event.preventDefault(); }}><DialogHeader><DialogTitle>Delete post?</DialogTitle><DialogDescription>This cannot be undone.</DialogDescription></DialogHeader>{error && <p role="alert" className="text-destructive">Could not confirm deletion. Refresh the list and try again.</p>}<DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" disabled={mutation.isPending} onClick={remove}>{mutation.isPending ? "Deleting…" : "Delete post"}</Button></DialogFooter></DialogContent></Dialog></>}
  </article>;
}
