"use client";
import { useCallback, useId, useRef, useState, type FormEvent } from "react";
import { CaptchaChallenge, captchaRequired } from "./captcha-challenge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { recoveryRequestSchema } from "@/lib/auth/recovery";

async function submitRequest(email: string, captchaToken?: string) {
  return (await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, ...(captchaToken ? { captchaToken } : {}) }) })).ok;
}
export function ForgotPasswordForm({ submit = submitRequest, onSuccess }: { submit?: (email: string, captchaToken?: string) => Promise<boolean>; onSuccess?: () => void }) {
  const id = useId(); const busy = useRef(false);
  const [email, setEmail] = useState(""); const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle"); const [captchaToken, setCaptchaToken] = useState<string>(); const [captchaReset, setCaptchaReset] = useState(0);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy.current) return;
    const parsed = recoveryRequestSchema.safeParse({ email });
    if (!parsed.success) { setError("Enter a valid email address."); return; }
    if (captchaRequired && !captchaToken) { setError("Complete the security check before continuing."); return; }
    setError(""); busy.current = true; setState("loading");
    try { const succeeded = await submit(parsed.data.email, captchaToken); setState(succeeded ? "success" : "error"); if (succeeded) onSuccess?.(); } catch { setState("error"); } finally { busy.current = false; setCaptchaReset((current) => current + 1); setCaptchaToken(undefined); }
  }
  const setChallengeToken = useCallback((token: string) => setCaptchaToken(token || undefined), []);
  return <form action="/api/auth/forgot-password" method="post" onSubmit={handleSubmit} noValidate aria-busy={state === "loading"} className="grid gap-5">
    <div className="grid gap-2"><Label htmlFor={id}>Email address</Label><Input id={id} name="email" type="email" autoComplete="email" required value={email} disabled={state === "loading"} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onChange={(event) => setEmail(event.target.value)} />{error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}</div>
    <CaptchaChallenge onChange={setChallengeToken} resetKey={captchaReset} disabled={state === "loading"} />
    <Button type="submit" loading={state === "loading"}>{state === "loading" ? "Sending..." : "Send recovery link"}</Button>
    {state === "success" && <p role="status" className="text-sm">If this address is eligible, check your email for a recovery link. Open it in this browser.</p>}
    {state === "error" && <p role="alert" className="text-sm text-destructive">Recovery is temporarily unavailable. Please try again.</p>}
  </form>;
}
