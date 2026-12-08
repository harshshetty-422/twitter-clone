"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordSchema, type ResetPasswordValues } from "@/lib/auth/recovery";

type Result = "updated" | "updated_revocation_unconfirmed" | "error";
async function submitReset(values: ResetPasswordValues): Promise<Result> {
  const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
  if (!response.ok) return "error";
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("result" in body)) return "error";
  return body.result === "updated" || body.result === "updated_revocation_unconfirmed" ? body.result : "error";
}
export function ResetPasswordForm({ submit = submitReset, onSuccess = (result) => window.location.replace(result === "updated" ? "/login?reset=done" : "/login?reset=revocation-unconfirmed") }: { submit?: (values: ResetPasswordValues) => Promise<Result>; onSuccess?: (result: Exclude<Result, "error">) => void }) {
  const id = useId(); const busy = useRef(false);
  const [values, setValues] = useState<ResetPasswordValues>({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof ResetPasswordValues, string>>>({});
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy.current) return;
    const parsed = resetPasswordSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<keyof ResetPasswordValues, string>> = {};
      for (const issue of parsed.error.issues) { const field = issue.path[0]; if ((field === "password" || field === "confirmPassword") && !next[field]) next[field] = issue.message; }
      setErrors(next); return;
    }
    setErrors({}); busy.current = true; setState("loading");
    try { const result = await submit(parsed.data); if (result === "error") setState("error"); else onSuccess(result); } catch { setState("error"); } finally { busy.current = false; }
  }
  return <form action="/api/auth/reset-password" method="post" onSubmit={handleSubmit} noValidate aria-busy={state === "loading"} className="grid gap-5">
    {([{ name: "password", label: "New password" }, { name: "confirmPassword", label: "Confirm password" }] as const).map(({ name, label }) => <div key={name} className="grid gap-2">
      <Label htmlFor={`${id}-${name}`}>{label}</Label><Input id={`${id}-${name}`} name={name} type="password" autoComplete="new-password" required disabled={state === "loading"} value={values[name]} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${id}-${name}-error` : name === "password" ? `${id}-hint` : undefined} onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))} />
      {errors[name] ? <p id={`${id}-${name}-error`} role="alert" className="text-sm text-destructive">{errors[name]}</p> : name === "password" ? <p id={`${id}-hint`} className="text-sm text-muted-foreground">Use at least 8 characters, up to 72 UTF-8 bytes.</p> : null}
    </div>)}
    <Button type="submit" loading={state === "loading"}>{state === "loading" ? "Updating..." : "Update password"}</Button>
    {state === "error" && <p role="alert" className="text-sm text-destructive">Password could not be updated. Check your session and try again.</p>}
  </form>;
}
