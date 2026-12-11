"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { ProfileResponse } from "@twitter-clone/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changedProfileFields, editProfileSchema, profileValues, reloadAccountHome, type ProfilePatch, type EditValues } from "@/lib/profile-edit";

export type EditState = "idle" | "submitting" | "conflict" | "validation" | "auth" | "uncertain";
export function ProfileEditForm({ profile, state, onSubmit, formId, onDraftChange }: { profile: ProfileResponse; state: EditState; onSubmit: (patch: ProfilePatch) => void; formId?: string; onDraftChange?: (values: EditValues) => void }) {
  const id = useId(); const [values, setValues] = useState(() => profileValues(profile));
  const locked = useRef(false);
  const parsed = editProfileSchema.safeParse(values);
  const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors;
  const patch = parsed.success ? changedProfileFields(profile, parsed.data) : {};
  const busy = state === "submitting";
  useEffect(() => { if (state !== "submitting") locked.current = false; }, [state]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || busy || state === "uncertain" || !parsed.success || Object.keys(patch).length === 0) return;
    locked.current = true; onSubmit(patch);
  }
  return <form id={formId} onSubmit={submit} noValidate aria-busy={busy} className="grid gap-4">
    {([ { name: "displayName", label: "Display name", limit: 50 }, { name: "username", label: "Username", limit: 15 }, { name: "bio", label: "Bio", limit: 160 } ] as const).map(({ name, label, limit }) => {
      const error = errors[name]?.[0]; const fieldId = `${id}-${name}`;
      const props = { id: fieldId, name, value: values[name], disabled: busy || state === "uncertain", "aria-invalid": !!error, "aria-describedby": `${fieldId}-count${error ? ` ${fieldId}-error` : ""}`, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => (() => { const next = { ...values, [name]: event.target.value }; setValues(next); onDraftChange?.(next); })() };
      return <div key={name} className="grid gap-1"><Label htmlFor={fieldId}>{label}</Label>{name === "bio" ? <Textarea {...props} /> : <Input {...props} />}<p id={`${fieldId}-count`} className="text-sm text-muted-foreground">{Array.from(values[name]).length}/{limit}</p>{error && <p id={`${fieldId}-error`} className="text-sm text-destructive">{error}</p>}</div>;
    })}
    {state === "conflict" && <p role="alert" className="text-sm text-destructive">That username is unavailable. Choose another.</p>}
    {state === "validation" && <p role="alert" className="text-sm text-destructive">Check your profile details and try again.</p>}
    {state === "auth" && <p role="alert" className="text-sm text-destructive">Your session could not be verified. Sign in again.</p>}
    {state === "uncertain" && <div role="alert" className="space-y-2 text-sm"><p>The update may have been saved. Return home to refresh your account, then open Profile before trying again.</p><Button variant="outline" onClick={reloadAccountHome}>Return home and refresh</Button></div>}
    {!formId && <Button type="submit" loading={busy} disabled={!parsed.success || Object.keys(patch).length === 0 || state === "uncertain" || state === "auth"}>{busy ? "Saving..." : "Save changes"}</Button>}
  </form>;
}
