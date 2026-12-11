"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ProfileResponse } from "@twitter-clone/shared";
import { usePrivateSession } from "@/components/query-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { isProfileResponse } from "@/lib/profile";
import { applyProfileUpdate } from "@/lib/profile-update-cache";
import { sessionMutationCallbacks, sessionMutationOptions } from "@/lib/session-mutation";
import { prepareImage, ImagePreparationError } from "@/lib/prepare-image";
import { ApiClientError } from "@/lib/api-client";
import { reloadAccountHome } from "@/lib/profile-edit";

type Attempt = { file: File | null; key: string };
export function AvatarEditor({ profile, onLockChange, disabled, onDraftChange, previewMode = false }: { profile: ProfileResponse; onLockChange: (locked: boolean) => void; disabled: boolean; onDraftChange?: (dirty: boolean) => void; previewMode?: boolean }) {
  const session = usePrivateSession(); const cache = useQueryClient(); const router = useRouter(); const id = useId();
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState<string>();
  const [attempt, setAttempt] = useState<Attempt | null>(null); const [message, setMessage] = useState(""); const busy = useRef(false);
  const [preparing, setPreparing] = useState(false); const selection = useRef(0);
  const previewRef = useRef<string | undefined>(undefined);
  useEffect(() => () => { selection.current++; if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);
  function selectFile(next: File | null) { if (previewRef.current) URL.revokeObjectURL(previewRef.current); const url = next ? URL.createObjectURL(next) : undefined; previewRef.current = url; setPreview(url); setFile(next); onDraftChange?.(!!next); }
  const lease = session ?? { isActive: () => false };
  const mutation = useMutation(sessionMutationOptions<ProfileResponse, Error, Attempt, unknown>(lease, { retry: false, mutationFn: async (current) => {
    if (!session || session.userId !== profile.id) throw new Error("Session unavailable");
    const body = current.file ? new FormData() : undefined; if (body && current.file) body.append("file", current.file);
    return session.api.request("/api/profiles/me/avatar", (data): data is ProfileResponse => isProfileResponse(data) && data.id === profile.id, { method: current.file ? "POST" : "DELETE", body, idempotencyKey: current.key });
  } }));
  function submit(selected: File | null) {
    if (!session || !session.isActive() || busy.current || disabled) return;
    const current = attempt ?? { file: selected, key: crypto.randomUUID() };
    busy.current = true; onLockChange(true); setAttempt(current); setMessage("");
    mutation.mutate(current, sessionMutationCallbacks<ProfileResponse, Error, Attempt, unknown>(lease, {
      onSuccess: (effects, updated) => { effects.commit(() => { busy.current = false; onLockChange(false); setAttempt(null); selectFile(null); setMessage("Profile photo updated."); applyProfileUpdate(cache, router, profile, updated); return undefined; }); },
      onError: (effects, error) => { effects.commit(() => { busy.current = false; if (error instanceof ApiClientError && [400, 413].includes(error.status ?? 0)) { setAttempt(null); onLockChange(false); setMessage("The image was rejected. Choose another image."); } else setMessage("Could not confirm the photo update. Retry the same request, or refresh your profile before starting again."); return undefined; }); },
    }));
  }
  return <section aria-label="Profile photo" className="relative -mt-10 mb-4 grid gap-2 sm:-mt-14">
    <div className="relative aspect-square size-24 shrink-0 rounded-full border-4 border-background bg-background sm:size-28">
      <Avatar name={profile.displayName} src={preview ?? profile.avatarUrl ?? undefined} className="aspect-square size-full shrink-0 rounded-full text-2xl" />
      {!previewMode && <label htmlFor={id} className={`absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white focus-within:ring-2 focus-within:ring-interaction-focus ${disabled || preparing || mutation.isPending || attempt ? "cursor-not-allowed" : "cursor-pointer"}`}>
        <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7.8 6H5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V9a3 3 0 0 0-3-3h-2.8L14.5 4Z"/><circle cx="12" cy="13" r="3"/></svg><span className="sr-only">Choose a profile photo (JPEG, PNG or WebP, up to 2 MiB)</span>
        <input className="sr-only" id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || mutation.isPending || !!attempt || preparing} onChange={(event) => {
          const next = event.target.files?.[0]; event.currentTarget.value = ""; if (!next) return;
          const generation = ++selection.current; setPreparing(true); setMessage("Preparing image..."); onLockChange(true);
          void prepareImage(next, "avatar").then((prepared) => { if (selection.current === generation) { selectFile(prepared); setMessage(""); } }).catch((error: unknown) => { if (selection.current === generation) setMessage(error instanceof ImagePreparationError ? error.message : "Unable to prepare this image. Try another image."); }).finally(() => { if (selection.current === generation) { setPreparing(false); onLockChange(false); } });
        }} />
      </label>}
    </div>
    {!previewMode && <div className="flex flex-wrap items-center gap-2"><span className="sr-only">Photo changes are saved separately from profile details.</span>{(file || attempt) && <Button type="button" size="sm" disabled={disabled || preparing || mutation.isPending} onClick={() => submit(file)}>{mutation.isPending ? "Saving photo..." : attempt ? "Retry photo update" : "Save photo"}</Button>}{profile.avatarUrl && !file && !attempt && <Button type="button" variant="outline" size="sm" disabled={disabled || preparing || mutation.isPending} onClick={() => submit(null)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/></svg>Remove photo</Button>}{file && !attempt && <Button type="button" variant="ghost" size="sm" disabled={disabled || preparing || mutation.isPending} onClick={() => { selectFile(null); setMessage(""); }}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>Cancel selection</Button>}</div>}
    {!previewMode && <p role={attempt ? "alert" : "status"} className="text-sm text-muted-foreground">{message}</p>}
    {!previewMode && attempt && message && <Button type="button" variant="outline" onClick={reloadAccountHome}>Return home and refresh</Button>}
  </section>;
}
