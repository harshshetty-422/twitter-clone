"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { CaptchaChallenge, captchaRequired } from "./captcha-challenge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginValues } from "@/lib/auth/login";

type SubmitLogin = (values: LoginValues) => Promise<boolean>;
async function submitToServer(values: LoginValues) {
  const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
  return response.ok;
}
export function LoginForm({ submit = submitToServer, onSuccess = () => window.location.replace("/onboarding") }: { submit?: SubmitLogin; onSuccess?: () => void }) {
  const id = useId();
  const [values, setValues] = useState<LoginValues>({ email: "", password: "" }); const [captchaReset, setCaptchaReset] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<keyof LoginValues, string>>>({});
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<keyof LoginValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password") && !next[field]) next[field] = issue.message;
      }
      setErrors(next); setState("idle"); return;
    }
    if (captchaRequired && !values.captchaToken) { setErrors({ captchaToken: "Complete the security check before signing in." }); return; }
    setErrors({}); setState("loading");
    try { if (await submit(parsed.data)) onSuccess(); else setState("error"); }
    catch { setState("error"); }
    finally { setCaptchaReset((current) => current + 1); setValues((current) => ({ ...current, captchaToken: undefined })); }
  }
  const setCaptchaToken = useCallback((captchaToken: string) => setValues((current) => ({ ...current, captchaToken: captchaToken || undefined })), []);
  return <form action="/api/auth/login" method="post" onSubmit={handleSubmit} noValidate aria-busy={state === "loading"} className="grid gap-5">
    {([ { name: "email", label: "Email address", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" } ] as const).map(({ name, label, type, autoComplete }) => <div className="grid gap-2" key={name}>
      <Label htmlFor={`${id}-${name}`}>{label}</Label>
      <Input id={`${id}-${name}`} name={name} type={type} autoComplete={autoComplete} required disabled={state === "loading"} value={values[name]} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${id}-${name}-error` : undefined} onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))} />
      {errors[name] && <p id={`${id}-${name}-error`} role="alert" className="text-sm text-destructive">{errors[name]}</p>}
    </div>)}
    <CaptchaChallenge onChange={setCaptchaToken} resetKey={captchaReset} disabled={state === "loading"} />
    {errors.captchaToken && <p role="alert" className="text-sm text-destructive">{errors.captchaToken}</p>}
    <Button type="submit" loading={state === "loading"} className="w-full">{state === "loading" ? "Signing in?" : "Sign in"}</Button>
    {state === "error" && <p role="alert" className="text-sm text-destructive">Unable to sign in. Check your details or try again.</p>}
  </form>;
}
