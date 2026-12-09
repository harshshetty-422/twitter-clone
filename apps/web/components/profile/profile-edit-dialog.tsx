"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ProfileResponse } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ApiClientError } from "@/lib/api-client";
import { applyProfileUpdate } from "@/lib/profile-update-cache";
import { sessionMutationOptions } from "@/lib/session-mutation";
import { profileEditErrorState, updateProfile, type ProfilePatch } from "@/lib/profile-edit";
import { ProfileEditForm, type EditState } from "./profile-edit-form";

export function ProfileEditDialog({ profile }: { profile: ProfileResponse }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const router = useRouter();
  const [open, setOpen] = useState(false); const [state, setState] = useState<EditState>("idle");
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
  const locked = state === "submitting" || state === "uncertain";
  return <Dialog open={open} onOpenChange={(next) => { if (!locked) { setOpen(next); if (!next) setState("idle"); } }}>
    <DialogTrigger asChild><Button variant="outline">Edit profile</Button></DialogTrigger>
    <DialogContent showCloseButton={!locked} onEscapeKeyDown={(event) => { if (locked) event.preventDefault(); }} onInteractOutside={(event) => { if (locked) event.preventDefault(); }}>
      <DialogHeader><DialogTitle>Edit profile</DialogTitle><DialogDescription>Update your display name, username or bio.</DialogDescription></DialogHeader>
      <ProfileEditForm profile={profile} state={state} onSubmit={(patch) => { if (state === "submitting" || mutation.isPending) return; setState("submitting"); mutation.mutate(patch); }} />
    </DialogContent>
  </Dialog>;
}
