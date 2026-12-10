"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Reply } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { useShellAccount } from "@/components/shell/account-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PostCard } from "@/components/posts/post-card";
import { createReply, deleteReply, fetchPost, fetchReplies, isDefinitePostRejection, validPostContent } from "@/lib/posts";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import { likeMutationKey, postFocusRefetch } from "@/lib/like-cache";

type Attempt = { content: string; key: string };
export function PostDetail({ viewerId, postId }: { viewerId: string; postId: string }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const account = useShellAccount();
  const enabled = !!session && session.userId === viewerId && session.isActive();
  const lease = session ?? { isActive: () => false };
  const [content, setContent] = useState(""); const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [message, setMessage] = useState(""); const [target, setTarget] = useState<Reply | null>(null); const [deletionError, setDeletionError] = useState("");
  const busy = useRef(false); const uncertain = useRef(false);
  const post = useQuery({ queryKey: queryKeys.post(viewerId, postId), enabled, queryFn: ({ signal }) => { if (!session || !session.isActive() || session.userId !== viewerId) throw new Error("Session unavailable"); return fetchPost(session.api, postId, signal); }, refetchOnWindowFocus: () => postFocusRefetch(cache, viewerId) });
  const replies = useInfiniteQuery({ queryKey: queryKeys.replies(viewerId, postId), enabled: enabled && !!post.data, initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) => { if (!session || !session.isActive() || session.userId !== viewerId) throw new Error("Session unavailable"); return fetchReplies(session.api, postId, pageParam, signal); }, getNextPageParam: (page) => page.nextCursor ?? undefined, refetchOnWindowFocus: "always" });
  function reconcile() {
    for (const queryKey of [queryKeys.post(viewerId, postId), queryKeys.replies(viewerId, postId), queryKeys.feed(viewerId), ["user", viewerId, "posts"]]) {
      void cache.cancelQueries({ queryKey });
      // A pending optimistic like will invalidate all post queries when it settles.
      const defer = queryKey[2] !== "replies" && cache.isMutating({ mutationKey: likeMutationKey(viewerId), exact: true }) > 0;
      void cache.invalidateQueries({ queryKey, refetchType: defer ? "none" : "active" });
    }
  }
  const create = useMutation(sessionMutationOptions<Reply, Error, Attempt, unknown>(lease, { retry: false, mutationFn: (value) => createReply(session!.api, postId, value.content, value.key) }));
  const remove = useMutation(sessionMutationOptions<undefined, Error, string, unknown>(lease, { retry: false, mutationFn: (id) => deleteReply(session!.api, id) }));
  function submit() {
    if (!enabled || busy.current || (!attempt && !validPostContent(content))) return;
    const value = attempt ?? { content, key: crypto.randomUUID() }; busy.current = true; setAttempt(value); setMessage("");
    create.mutate(value, sessionMutationCallbacks<Reply, Error, Attempt, unknown>(lease, {
      onSuccess: (effects) => { effects.commit(() => { busy.current = false; uncertain.current = false; setContent(""); setAttempt(null); setMessage("Reply posted."); reconcile(); return undefined; }); },
      onError: (effects, error) => { effects.commit(() => { busy.current = false; if (!uncertain.current && isDefinitePostRejection(error)) { setAttempt(null); setMessage("Reply was not submitted. Check your draft and try again."); } else { uncertain.current = true; setMessage("The result is uncertain. Retry this same reply; check the replies before leaving or reloading."); reconcile(); } return undefined; }); },
    }));
  }
  function confirmDelete() {
    if (!enabled || !target || busy.current) return;
    busy.current = true; setDeletionError("");
    remove.mutate(target.id, sessionMutationCallbacks<undefined, Error, string, unknown>(lease, {
      onSuccess: (effects) => { effects.commit(() => { busy.current = false; setTarget(null); reconcile(); return undefined; }); },
      onError: (effects) => { effects.commit(() => { busy.current = false; setDeletionError("Deletion could not be confirmed. Refresh the replies before trying again."); reconcile(); return undefined; }); },
    }));
  }
  if (!enabled) return <p role="alert" className="p-4">Session unavailable.</p>;
  return <section><header className="flex items-center gap-5 border-b border-border px-page-gutter py-4"><Link href="/" aria-label="Back to home" className="rounded-pill px-2 focus-visible:ring-2 focus-visible:ring-interaction-focus">←</Link><h1 className="text-xl font-bold">Post</h1></header>
    {post.isPending ? <p role="status" className="p-4">Loading post…</p> : post.isError || !post.data ? <div role="alert" className="p-4"><p>Could not load this post.</p><Button variant="outline" onClick={() => void post.refetch()}>Try again</Button></div> : <>
      <PostCard post={post.data} viewerId={viewerId} />
      <form id="reply-composer" onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex gap-3 border-b border-border px-page-gutter py-4">
        {account && <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} />}
        <div className="min-w-0 flex-1"><label htmlFor="reply-content" className="sr-only">Write a reply</label><Textarea id="reply-content" placeholder="Post your reply" value={content} disabled={!!attempt} onChange={(event) => setContent(event.target.value)} aria-describedby="reply-count reply-status" />
          <div className="mt-2 flex items-center justify-end gap-4"><span id="reply-count">{Array.from(content).length} / 280</span><Button type="submit" disabled={create.isPending || (!attempt && !validPostContent(content))}>{create.isPending ? "Replying…" : attempt ? "Retry reply" : "Reply"}</Button></div><p id="reply-status" role="status">{message}</p></div>
      </form>
      {replies.isPending ? <p role="status" className="p-4">Loading replies…</p> : !replies.data ? <div role="alert" className="p-4"><p>Could not load replies.</p><Button variant="outline" onClick={() => void replies.refetch()}>Try again</Button></div> : <>
        {replies.data.pages.flatMap((page) => page.items).filter((reply, index, all) => all.findIndex((item) => item.id === reply.id) === index).map((reply) => <article key={reply.id} className="flex gap-3 border-b border-border px-page-gutter py-4"><Avatar name={reply.author.displayName} src={reply.author.avatarUrl ?? undefined} /><div className="min-w-0 flex-1"><Link href={`/profile/${encodeURIComponent(reply.author.username)}`} className="font-bold hover:underline">{reply.author.displayName}</Link> <span className="text-sm text-muted-foreground">@{reply.author.username}</span><p className="whitespace-pre-wrap break-words">{reply.content}</p><time dateTime={reply.createdAt} className="text-sm text-muted-foreground">{new Date(reply.createdAt).toLocaleString()}</time></div>{reply.author.id === viewerId && <Button variant="ghost" onClick={() => { setDeletionError(""); setTarget(reply); }}>Delete</Button>}</article>)}
        {replies.data.pages.every((page) => !page.items.length) && <p className="p-4 text-muted-foreground">No replies yet.</p>}
        {replies.isError && <div role="alert" className="p-4">Could not load replies. <Button variant="outline" onClick={() => void (replies.isFetchNextPageError ? replies.fetchNextPage() : replies.refetch())}>Try again</Button></div>}
        {replies.hasNextPage && !replies.isError && <Button className="m-4" variant="outline" disabled={replies.isFetching} onClick={() => { if (!replies.isFetching) void replies.fetchNextPage(); }}>{replies.isFetchingNextPage ? "Loading…" : "Load more"}</Button>}
      </>}
    </>}
    <Dialog open={!!target} onOpenChange={(open) => { if (!open && !remove.isPending) setTarget(null); }}><DialogContent><DialogHeader><DialogTitle>Delete reply?</DialogTitle><DialogDescription>This cannot be undone.</DialogDescription></DialogHeader>{deletionError && <p role="alert">{deletionError}</p>}<DialogFooter><Button variant="outline" disabled={remove.isPending} onClick={() => setTarget(null)}>Cancel</Button><Button variant="destructive" disabled={remove.isPending || !!deletionError} onClick={confirmDelete}>{remove.isPending ? "Deleting…" : "Delete reply"}</Button></DialogFooter></DialogContent></Dialog>
  </section>;
}
