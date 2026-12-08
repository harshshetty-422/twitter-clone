"use client";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { onboardingSchema, type OnboardingValues } from "@/lib/auth/onboarding";

type Result = "success" | "duplicate" | "error";
async function submitToServer(values: OnboardingValues): Promise<Result> {
  const response = await fetch("/api/auth/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
  return response.ok ? "success" : response.status === 409 ? "duplicate" : "error";
}
export function OnboardingForm({ submit = submitToServer, onSuccess = () => window.location.replace("/") }: { submit?: (values: OnboardingValues) => Promise<Result>; onSuccess?: () => void }) {
  const id = useId();
  const [values, setValues] = useState<OnboardingValues>({ username: "", displayName: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof OnboardingValues, string>>>({});
  const [state, setState] = useState<"idle" | "loading" | "duplicate" | "error">("idle");
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = onboardingSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<keyof OnboardingValues, string>> = {};
      for (const issue of parsed.error.issues) { const field = issue.path[0]; if ((field === "username" || field === "displayName") && !next[field]) next[field] = issue.message; }
      setErrors(next); setState("idle"); return;
    }
    setErrors({}); setState("loading");
    try { const result = await submit(parsed.data); if (result === "success") onSuccess(); else setState(result); } catch { setState("error"); }
  }
  return <form action="/api/auth/onboarding" method="post" onSubmit={handleSubmit} noValidate aria-busy={state === "loading"} className="grid gap-5">
    {([{ name: "username", label: "Username", autoComplete: "username" }, { name: "displayName", label: "Display name", autoComplete: "nickname" }] as const).map(({ name, label, autoComplete }) => <div key={name} className="grid gap-2">
      <Label htmlFor={`${id}-${name}`}>{label}</Label>
      <Input id={`${id}-${name}`} name={name} autoComplete={autoComplete} required disabled={state === "loading"} value={values[name]} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${id}-${name}-error` : name === "username" ? `${id}-hint` : undefined} onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))} />
      {errors[name] ? <p id={`${id}-${name}-error`} role="alert" className="text-sm text-destructive">{errors[name]}</p> : name === "username" ? <p id={`${id}-hint`} className="text-sm text-muted-foreground">3-15 lowercase letters, numbers or underscores.</p> : null}
    </div>)}
    <Button type="submit" loading={state === "loading"} className="w-full">{state === "loading" ? "Saving..." : "Complete profile"}</Button>
    {state === "duplicate" && <p role="alert" className="text-sm text-destructive">Username is unavailable or your profile is already complete. Try another username or refresh.</p>}
    {state === "error" && <p role="alert" className="text-sm text-destructive">Could not complete your profile. Please try again.</p>}
  </form>;
}
