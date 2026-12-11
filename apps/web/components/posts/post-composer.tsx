"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createPost, uploadPostImage, isDefinitePostRejection, validPostContent } from "@/lib/posts";
import { prepareImage, ImagePreparationError } from "@/lib/prepare-image";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import type { Post } from "@twitter-clone/shared";
import { useShellAccount } from "@/components/shell/account-context";
import { Avatar } from "@/components/ui/avatar";
import { insertConfirmedFeedPost, reconcileFeed } from "@/lib/feed-cache";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Submission = { content: string; key: string; file: File | null; uploadKey: string; mediaId?: string; altText: string };
function useComposerState() {
  const session = usePrivateSession(); const cache = useQueryClient();
  const [content, setContent] = useState(""); const [file, setFile] = useState<File | null>(null); const [altText, setAltText] = useState(""); const [preview, setPreview] = useState(""); const [attempt, setAttempt] = useState<Submission | null>(null);
  const [preparing, setPreparing] = useState(false); const selection = useRef(0);
  useEffect(() => () => { selection.current++; }, []);
  const [message, setMessage] = useState(""); const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false); const [confirmDiscard, setConfirmDiscard] = useState(false);
  const busy = useRef(false); const uncertain = useRef(false); const trigger = useRef<HTMLElement | null>(null); const lease = session ?? { isActive: () => false };
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  async function selectFile(selected: File | undefined) {
    if (!selected) return;
    const generation = ++selection.current; setPreparing(true); setMessage("Preparing image?");
    try {
      const prepared = await prepareImage(selected, "post");
      if (selection.current !== generation) return;
      setFile(prepared); setPreview(URL.createObjectURL(prepared)); setAltText(""); setMessage(""); setFailed(false);
    } catch (error) { if (selection.current === generation) { setFailed(true); setMessage(error instanceof ImagePreparationError ? error.message : "Unable to prepare this image. Try another image."); } }
    finally { if (selection.current === generation) setPreparing(false); }
  }
  const mutation = useMutation(sessionMutationOptions<Post, Error, Submission, unknown>(lease, {
    retry: false, mutationFn: async (submission) => {
      if (!session) throw new Error("Session unavailable");
      if (submission.file && !submission.mediaId) { const result = await uploadPostImage(session.api, submission.file, submission.uploadKey); submission.mediaId = result.id; }
      if (!session.isActive()) throw new Error("Session unavailable");
      return submission.mediaId ? createPost(session.api, submission.content, submission.key, submission.mediaId, submission.altText.trim() || null) : createPost(session.api, submission.content, submission.key);
    },
  }));
  function submit() {
    if (!session || !session.isActive() || busy.current || preparing || (!attempt && !(validPostContent(content) || (file && content.isWellFormed() && !content.includes("\0") && Array.from(content).length <= 280)))) return;
    const submission = attempt ?? { content, key: crypto.randomUUID(), file, uploadKey: crypto.randomUUID(), altText };
    busy.current = true; setAttempt(submission); setFailed(false); setMessage("");
    mutation.mutate(submission, sessionMutationCallbacks<Post, Error, Submission, unknown>(lease, {
      onSuccess: (effects, post) => { effects.commit(() => { busy.current = false; uncertain.current = false; setContent(""); setFile(null); setPreview(""); setAltText(""); setAttempt(null); setFailed(false); setMessage("Your post was published."); setOpen(false); setConfirmDiscard(false); void cache.cancelQueries({ queryKey: queryKeys.feed(session.userId), exact: true }); insertConfirmedFeedPost(cache, session.userId, post); reconcileFeed(cache, session.userId); void cache.invalidateQueries({ queryKey: queryKeys.posts(session.userId, session.userId) }); return undefined; }); },
      onError: (effects, error) => { effects.commit(() => { busy.current = false; if (!submission.mediaId && !uncertain.current && isDefinitePostRejection(error)) { setAttempt(null); setFailed(true); setMessage("Your post was not submitted. Your draft is available to edit; check your session or the post and try again."); } else { uncertain.current = true; setFailed(true); setMessage("The result is uncertain. Retry this same post to avoid a duplicate. Before leaving or reloading, check your profile; this retry key will be lost."); } return undefined; }); },
    }));
  }
  function requestClose() { if (busy.current) return; if (content || file || attempt) setConfirmDiscard(true); else setOpen(false); }
  function openCompose() { trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setOpen(true); }
  function restoreFocus() { trigger.current?.focus(); }
  function discard() { if (busy.current) return; setContent(""); setFile(null); setPreview(""); setAltText(""); setAttempt(null); uncertain.current = false; setFailed(false); setMessage(""); setConfirmDiscard(false); setOpen(false); }
  return { session, content, setContent, file, setFile, setPreview, altText, setAltText, preview, selectFile, preparing, attempt, message, failed, pending: mutation.isPending, submit, open, setOpen, openCompose, restoreFocus, confirmDiscard, setConfirmDiscard, requestClose, discard };
}
type ComposerState = ReturnType<typeof useComposerState>;
const Context = createContext<ComposerState | null>(null);
export function useComposer() { return useContext(Context); }

export function PostComposerProvider({ children }: { children: ReactNode }) {
  const state = useComposerState();
  return <Context.Provider value={state}>{children}<Dialog open={state.open} onOpenChange={(next) => { if (next) state.setOpen(true); else state.requestClose(); }}>
    <DialogContent showCloseButton={false} className="inset-0 flex h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 md:inset-auto md:left-1/2 md:top-[10%] md:h-auto md:max-h-[80dvh] md:w-[min(600px,calc(100%-2rem))] md:-translate-x-1/2 md:rounded-lg md:border" onCloseAutoFocus={(event) => { event.preventDefault(); state.restoreFocus(); }} onEscapeKeyDown={(event) => { if (state.pending) event.preventDefault(); }} onInteractOutside={(event) => { if (state.pending) event.preventDefault(); }}>
      <DialogHeader className="flex-row items-center gap-4 px-page-gutter pt-[max(0.75rem,env(safe-area-inset-top))]"><Button variant="ghost" size="icon" disabled={state.pending} aria-label="Close compose dialog" onClick={state.requestClose}>×</Button><DialogTitle>Compose post</DialogTitle><DialogDescription className="sr-only">Write a post of up to 280 characters and optionally attach an image.</DialogDescription></DialogHeader>
      <PostComposerForm state={state} />
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </DialogContent>
  </Dialog><Dialog open={state.confirmDiscard} onOpenChange={state.setConfirmDiscard}><DialogContent><DialogHeader><DialogTitle>Discard post?</DialogTitle><DialogDescription>{state.attempt ? "The post may already have been submitted. Check your profile before discarding; its retry key will be lost." : "Your draft will be lost."}</DialogDescription></DialogHeader><DialogFooter><DialogClose asChild><Button variant="outline">Keep writing</Button></DialogClose><Button variant="destructive" onClick={state.discard}>Discard</Button></DialogFooter></DialogContent></Dialog></Context.Provider>;
}

export function PostComposer() {
  const state = useComposer();
  return state ? <PostComposerForm state={state} /> : <StandaloneComposer />;
}
function StandaloneComposer() { const state = useComposerState(); return <PostComposerForm state={state} />; }
function PostComposerForm({ state }: { state: ComposerState }) {
  const account = useShellAccount(); const id = useId(); const [keyboardFocus, setKeyboardFocus] = useState(false);
  useEffect(() => { const keyboard = (event: KeyboardEvent) => { if (event.key === "Tab") setKeyboardFocus(true); }; const pointer = () => setKeyboardFocus(false); document.addEventListener("keydown", keyboard, true); document.addEventListener("pointerdown", pointer, true); return () => { document.removeEventListener("keydown", keyboard, true); document.removeEventListener("pointerdown", pointer, true); }; }, []);
  const count = Array.from(state.content).length;
  return <form className="flex gap-3 border-b border-border px-page-gutter py-4" onSubmit={(event) => { event.preventDefault(); state.submit(); }}>
    {account && <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} size="lg" />}
    <div className="min-w-0 flex-1"><label htmlFor={`${id}-content`} className="sr-only">Create a post</label>
    <Textarea id={`${id}-content`} value={state.content} onChange={(event) => state.setContent(event.target.value)} disabled={!!state.attempt} placeholder="What's happening?" aria-describedby={`${id}-count ${id}-status`} rows={2} className={`min-h-16 resize-none border-0 bg-transparent px-0 py-3 text-xl shadow-none focus-visible:border-transparent focus-visible:ring-0 focus-visible:ring-offset-0 disabled:bg-transparent ${keyboardFocus ? "focus-visible:shadow-[inset_0_-2px_0_var(--muted-foreground)] forced-colors:focus-visible:outline forced-colors:focus-visible:outline-2" : "focus-visible:shadow-none"}`} />
    {state.preview && <div className="relative my-3 overflow-hidden rounded-lg border border-border"><img src={state.preview} alt="Selected image preview" className="max-h-80 w-full object-contain" /><Button type="button" variant="secondary" size="sm" className="absolute right-2 top-2" disabled={!!state.attempt} onClick={() => { state.setFile(null); state.setPreview(""); state.setAltText(""); }}>Remove image</Button></div>}
    {state.file && <div className="mb-3"><label htmlFor={`${id}-alt`} className="text-sm text-muted-foreground">Image description (optional)</label><Textarea id={`${id}-alt`} value={state.altText} onChange={(event) => state.setAltText(event.target.value)} disabled={!!state.attempt} maxLength={500} rows={2} placeholder="Describe this image" /></div>}
    <div className="flex flex-wrap items-center justify-end gap-4 border-t border-border pt-3"><label className={`mr-auto inline-flex cursor-pointer items-center rounded-md px-2 py-2 text-sm text-primary focus-within:ring-2 focus-within:ring-interaction-focus ${state.attempt ? "opacity-50" : "hover:bg-primary/10"}`}><svg aria-hidden="true" className="mr-1 size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg> Add image<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!state.attempt || state.preparing} onChange={(event) => { void state.selectFile(event.target.files?.[0]); event.target.value = ""; }} /></label><span id={`${id}-count`} className={count > 280 ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{count} / 280</span><Button type="submit" disabled={!state.session || state.pending || state.preparing || (!state.attempt && !(validPostContent(state.content) || (state.file && state.content.isWellFormed() && !state.content.includes("\0") && count <= 280)))}>{state.pending ? "Posting…" : state.failed && state.attempt ? "Retry post" : "Post"}</Button></div>
    <p id={`${id}-status`} role={state.failed ? "alert" : "status"} className="text-sm text-muted-foreground">{state.message}</p></div>
  </form>;
}
