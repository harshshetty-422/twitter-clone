"use client";

import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ProfileResponse } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ApiClientError } from "@/lib/api-client";
import { applyProfileUpdate } from "@/lib/profile-update-cache";
import { sessionMutationOptions } from "@/lib/session-mutation";
import { profileEditErrorState, updateProfile, profileValues, editProfileSchema, changedProfileFields, type ProfilePatch } from "@/lib/profile-edit";
import { ProfileEditForm, type EditState } from "./profile-edit-form";
import { AvatarEditor } from "./avatar-editor";

export function ProfileEditDialog({ profile }: { profile: ProfileResponse }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const router = useRouter();
  const [open, setOpen] = useState(false); const [state, setState] = useState<EditState>("idle");
  const [avatarLocked, setAvatarLocked] = useState(false); const [avatarDraft, setAvatarDraft] = useState(false); const [preview, setPreview] = useState(false); const [draft, setDraft] = useState(() => profileValues(profile)); const formId = useId();
  const lease = session ?? { isActive: () => false };
  const mutation = useMutation(sessionMutationOptions<ProfileResponse, Error, ProfilePatch, unknown>(lease, {
    retry: false,
    mutationFn: async (body) => {
      if (!session || session.userId !== profile.id) throw new ApiClientError("AUTH_REQUIRED", 401, "Authentication required.");
      return updateProfile(session.api, session.userId, body);
    },
  }, {
    onSuccess: (effects, updated) => { effects.commit(() => {
      applyProfileUpdate(cache, router, profile, updated);
      setOpen(false); setState("idle");
      return undefined;
    }); },
    onError: (effects, error) => { effects.commit(() => {
      setState(profileEditErrorState(error));
      return undefined;
    }); },
  }));
  const locked = state === "submitting" || state === "uncertain" || avatarLocked;
  return <Dialog open={open} onOpenChange={(next) => { if (!locked) { setOpen(next); if (!next) { setState("idle"); setPreview(false); setAvatarDraft(false); setDraft(profileValues(profile)); } } }}>
    <DialogTrigger asChild><Button variant="outline">Edit profile</Button></DialogTrigger>
    <DialogContent showCloseButton={false} className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl" onEscapeKeyDown={(event) => { if (locked) event.preventDefault(); }} onInteractOutside={(event) => { if (locked) event.preventDefault(); }}>
      <DialogHeader className="flex shrink-0 flex-row items-center gap-2 border-b border-border px-4 py-3 text-left"><Button type="button" variant="ghost" size="icon" aria-label="Close" disabled={locked} onClick={() => { setOpen(false); setPreview(false); setAvatarDraft(false); setDraft(profileValues(profile)); }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg></Button><DialogTitle className="flex-1">Edit profile</DialogTitle><DialogDescription className="sr-only">Edit your profile details and photo.</DialogDescription><Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => setPreview((value) => !value)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><span className="sr-only sm:not-sr-only">{preview ? "Edit" : "Preview"}</span></Button>{!preview && <Button type="submit" form={formId} size="sm" disabled={locked || avatarDraft || state === "auth" || !editProfileSchema.safeParse(draft).success || Object.keys(changedProfileFields(profile, draft)).length === 0}>{state === "submitting" ? "Saving..." : "Save changes"}</Button>}</DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><div aria-hidden="true" className="h-28 bg-gradient-to-br from-primary/40 via-primary/20 to-muted sm:h-36" />
        {open && <div className="px-4"><AvatarEditor profile={profile} onLockChange={setAvatarLocked} onDraftChange={setAvatarDraft} previewMode={preview} disabled={state !== "idle" || preview} /></div>}
        <div className="space-y-1 border-b border-border px-4 pb-4"><p className="text-lg font-bold">{draft.displayName || profile.displayName}</p><p className="text-sm text-muted-foreground">@{draft.username || profile.username}</p>{preview && draft.bio && <p className="whitespace-pre-wrap text-sm">{draft.bio}</p>}<div className="flex flex-wrap gap-x-4 pt-1 text-sm text-muted-foreground"><span><strong className="text-foreground">{profile.followingCount}</strong> Following</span><span><strong className="text-foreground">{profile.followerCount}</strong> Followers</span></div></div>
        {avatarDraft && !preview && <p className="px-4 pt-4 text-sm text-muted-foreground">Save or cancel your photo selection before saving profile details. Photo changes are saved separately.</p>}
        {preview && <p className="px-4 pt-4 text-sm text-muted-foreground" role="status">Previewing unsaved profile details. Photo changes are saved separately.</p>}
        <div className={preview ? "hidden" : "p-4"}><ProfileEditForm profile={profile} state={avatarLocked ? "submitting" : state} formId={formId} onDraftChange={setDraft} onSubmit={(patch) => { if (state === "submitting" || mutation.isPending || avatarLocked) return; setState("submitting"); mutation.mutate(patch); }} /></div>
      </div>
    </DialogContent>
  </Dialog>;
}
