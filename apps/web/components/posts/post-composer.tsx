"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createPost, isDefinitePostRejection, validPostContent } from "@/lib/posts";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import type { Post } from "@twitter-clone/shared";
import { useShellAccount } from "@/components/shell/account-context";
import { Avatar } from "@/components/ui/avatar";

type Submission = { content: string; key: string };
export function PostComposer() {
  const session = usePrivateSession(); const cache = useQueryClient(); const account = useShellAccount();
  const [content, setContent] = useState(""); const [attempt, setAttempt] = useState<Submission | null>(null);
  const [message, setMessage] = useState(""); const [failed, setFailed] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Tab") setKeyboardFocus(true); };
    const pointer = () => setKeyboardFocus(false);
    document.addEventListener("keydown", keyboard, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => { document.removeEventListener("keydown", keyboard, true); document.removeEventListener("pointerdown", pointer, true); };
  }, []);
  const busy = useRef(false); const uncertain = useRef(false); const lease = session ?? { isActive: () => false };
  const mutation = useMutation(sessionMutationOptions<Post, Error, Submission, unknown>(lease, {
    retry: false, mutationFn: (submission) => {
      if (!session) throw new Error("Session unavailable");
      return createPost(session.api, submission.content, submission.key);
    },
  }));
  const count = Array.from(content).length;
  function submit() {
    if (!session || !session.isActive() || busy.current || (!attempt && !validPostContent(content))) return;
    const submission = attempt ?? { content, key: crypto.randomUUID() };
    busy.current = true; setAttempt(submission); setFailed(false); setMessage("");
    mutation.mutate(submission, sessionMutationCallbacks<Post, Error, Submission, unknown>(lease, {
      onSuccess: (effects) => { effects.commit(() => { busy.current = false; uncertain.current = false; setContent(""); setAttempt(null); setFailed(false); setMessage("Your post was published."); void cache.invalidateQueries({ queryKey: queryKeys.posts(session.userId, session.userId) }); return undefined; }); },
      onError: (effects, error) => { effects.commit(() => { busy.current = false; if (!uncertain.current && isDefinitePostRejection(error)) { setAttempt(null); setFailed(true); setMessage("Your post was not submitted. Your draft is available to edit; check your session or the post and try again."); } else { uncertain.current = true; setFailed(true); setMessage("The result is uncertain. Retry this same post to avoid a duplicate. Before leaving or reloading, check your profile; this retry key will be lost."); } return undefined; }); },
    }));
  }
  return <form className="flex gap-3 border-b border-border px-page-gutter py-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
    {account && <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} size="lg" />}
    <div className="min-w-0 flex-1"><label htmlFor="post-content" className="sr-only">Create a post</label>
    <Textarea id="post-content" value={content} onChange={(event) => setContent(event.target.value)} disabled={!!attempt} placeholder="What is happening?" aria-describedby="post-count post-status" rows={2} className={`min-h-16 resize-none border-0 bg-transparent px-0 py-3 text-xl shadow-none focus-visible:border-transparent focus-visible:ring-0 focus-visible:ring-offset-0 disabled:bg-transparent ${keyboardFocus ? "focus-visible:shadow-[inset_0_-2px_0_var(--muted-foreground)] forced-colors:focus-visible:outline forced-colors:focus-visible:outline-2" : "focus-visible:shadow-none"}`} />
    <div className="flex flex-wrap items-center justify-end gap-4 border-t border-border pt-3"><span id="post-count" className={count > 280 ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{count} / 280</span><Button type="submit" disabled={!session || mutation.isPending || (!attempt && !validPostContent(content))}>{mutation.isPending ? "Posting…" : failed && attempt ? "Retry post" : "Post"}</Button></div>
    <p id="post-status" role={failed ? "alert" : "status"} className="text-sm text-muted-foreground">{message}</p></div>
  </form>;
}
