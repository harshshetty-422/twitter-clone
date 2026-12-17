"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { CaptchaChallenge, captchaRequired } from "./captcha-challenge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registrationSchema, type RegistrationValues } from "@/lib/auth/registration";

type Field = keyof RegistrationValues;
type Errors = Partial<Record<Field, string>>;
type SubmitRegistration = (values: RegistrationValues) => Promise<boolean>;

async function submitToServer(values: RegistrationValues): Promise<boolean> {
  const response = await fetch("/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values),
  });
  return response.ok;
}

export function RegistrationForm({ submit = submitToServer, onSuccess }: { submit?: SubmitRegistration; onSuccess?: () => void }) {
  const id = useId();
  const [values, setValues] = useState<RegistrationValues>({ email: "", password: "", confirmPassword: "" }); const [captchaReset, setCaptchaReset] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = registrationSchema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password" || field === "confirmPassword") && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      setState("idle");
      return;
    }
    if (captchaRequired && !values.captchaToken) { setErrors({ captchaToken: "Complete the security check before creating an account." }); return; }
    setErrors({});
    setState("loading");
    try {
      const ok = await submit(parsed.data);
      setState(ok ? "success" : "error");
      if (ok) { setValues({ email: "", password: "", confirmPassword: "" }); onSuccess?.(); }
    } catch {
      setState("error");
    } finally { setCaptchaReset((current) => current + 1); setValues((current) => ({ ...current, captchaToken: undefined })); }
  }
  const setCaptchaToken = useCallback((captchaToken: string) => setValues((current) => ({ ...current, captchaToken: captchaToken || undefined })), []);

  const fields: { name: Field; label: string; type: string; autoComplete: string }[] = [
    { name: "email", label: "Email address", type: "email", autoComplete: "email" },
    { name: "password", label: "Password", type: "password", autoComplete: "new-password" },
    { name: "confirmPassword", label: "Confirm password", type: "password", autoComplete: "new-password" },
  ];

  return (
    <form action="/api/auth/register" method="post" className="grid gap-5" onSubmit={handleSubmit} noValidate aria-busy={state === "loading"}>
      {fields.map(({ name, label, type, autoComplete }) => (
        <div className="grid gap-2" key={name}>
          <Label htmlFor={`${id}-${name}`}>{label}</Label>
          <Input id={`${id}-${name}`} name={name} type={type} autoComplete={autoComplete} required
            value={values[name]} disabled={state === "loading"} aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${id}-${name}-error` : name === "password" ? `${id}-password-hint` : undefined}
            onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))} />
          {errors[name] ? <p id={`${id}-${name}-error`} className="text-sm text-destructive" role="alert">{errors[name]}</p> :
            name === "password" ? <p id={`${id}-password-hint`} className="text-sm text-muted-foreground">Use at least 8 characters, up to 72 UTF-8 bytes.</p> : null}
        </div>
      ))}
      <CaptchaChallenge onChange={setCaptchaToken} resetKey={captchaReset} disabled={state === "loading"} />
      {errors.captchaToken && <p role="alert" className="text-sm text-destructive">{errors.captchaToken}</p>}
      <Button type="submit" loading={state === "loading"} className="w-full">{state === "loading" ? "Creating account…" : "Create account"}</Button>
      {state === "success" && <p className="text-sm text-foreground" role="status">If this address is eligible, check your email for a confirmation link. Open it in this browser.</p>}
      {state === "error" && <p className="text-sm text-destructive" role="alert">Registration is temporarily unavailable. Please try again later.</p>}
    </form>
  );
}
