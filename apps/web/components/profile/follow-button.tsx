"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setFollowing } from "@/lib/social";
import { fetchProfile } from "@/lib/profile";
import { reconcileFollowCaches, updateFollowCaches } from "@/lib/social-cache";
import { sessionMutationOptions } from "@/lib/session-mutation";
import { reconcileFeed } from "@/lib/feed-cache";
import { queryKeys } from "@/lib/query-keys";

// Serialize follow mutations within a session to prevent overlapping rollbacks.
const busySessions = new WeakSet<object>();
export function FollowButton({ viewerId, targetId, username, isFollowing }: { viewerId: string; targetId: string; username: string; isFollowing: boolean }) {
  const session = usePrivateSession(); const cache = useQueryClient();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lease = session ?? { isActive: () => false };
  const [open, setOpen] = useState(false); const [error, setError] = useState(false); const [uncertain, setUncertain] = useState(false);
  const mutation = useMutation(sessionMutationOptions<Awaited<ReturnType<typeof setFollowing>>, Error, boolean, { applied: boolean }>(lease, {
    retry: false,
    mutationFn: async (desired) => {
      if (!session || session.userId !== viewerId || targetId === viewerId || !session.isActive()) throw new Error("Session unavailable");
      const updated = await setFollowing(session.api, username, desired);
      if (updated.id !== targetId) throw new Error("Unexpected profile");
      return updated;
    },
  }, {
    onMutate: (effects, desired) => {
      let applied = false;
      effects.commit(() => { for (const type of ["profile", "followers", "following"]) void cache.cancelQueries({ queryKey: ["user", viewerId, type] }); void cache.cancelQueries({ queryKey: queryKeys.feed(viewerId), exact: true }); updateFollowCaches(cache, viewerId, targetId, desired); applied = true; return undefined; });
      return { applied };
    },
    onSuccess: (effects, updated) => { effects.commit(() => { cache.setQueryData(["user", viewerId, "profile", updated.username], updated); setOpen(false); setError(false); return undefined; }); },
    onError: async (effects, _error, desired, context) => {
      effects.commit(() => { if (context?.applied) updateFollowCaches(cache, viewerId, targetId, !desired); setError(true); setUncertain(true); return undefined; });
      if (!session) return;
      try {
        const actual = await fetchProfile(session.api, username, new AbortController().signal);
        if (actual.id !== targetId) throw new Error("Unexpected profile");
        effects.commit(() => { if (actual.isFollowing === desired) updateFollowCaches(cache, viewerId, targetId, desired); cache.setQueryData(["user", viewerId, "profile", actual.username], actual); setUncertain(false); return undefined; });
      } catch { /* Keep the control locked until the page is reloaded. */ }
    },
    onSettled: (effects) => { effects.commit(() => { if (session) busySessions.delete(session); reconcileFollowCaches(cache, viewerId); reconcileFeed(cache, viewerId); return undefined; }); },
  }));
  function submit(desired: boolean) {
    if (!session || !session.isActive()) return;
    if (busySessions.has(session)) { setError(true); return; }
    busySessions.add(session); setError(false); mutation.mutate(desired);
  }
  if (viewerId === targetId) return null;
  return <div className="flex flex-col items-end gap-1">
    <Button ref={triggerRef} variant={isFollowing ? "outline" : "primary"} disabled={mutation.isPending || uncertain} onClick={() => isFollowing ? setOpen(true) : submit(true)} className={isFollowing ? "group min-w-28 hover:border-destructive hover:bg-destructive/10 hover:text-destructive" : "min-w-28"} aria-label={`${isFollowing ? "Following" : "Follow"} @${username}`}>
      {isFollowing ? <><span className="group-hover:hidden">Following</span><span className="hidden group-hover:inline">Unfollow</span></> : "Follow"}
    </Button>
    {error && <p role="alert" className="max-w-48 text-right text-sm text-destructive">{uncertain ? "Could not confirm the change. Refresh this page." : "The follow status was refreshed."}</p>}
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) setOpen(next); }}><DialogContent showCloseButton={!mutation.isPending} onCloseAutoFocus={(event) => { event.preventDefault(); triggerRef.current?.focus(); }}>
      <DialogHeader><DialogTitle>Unfollow @{username}?</DialogTitle><DialogDescription>Their posts will no longer appear in your home feed.</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" disabled={uncertain} loading={mutation.isPending} onClick={() => submit(false)}>Unfollow</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}
