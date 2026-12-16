"use client";

import { useEffect, useId, useRef, useState } from "react";

declare global {
  interface Window { turnstile?: { render: (element: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void }; }
}

type Props = { onChange: (value: string) => void; resetKey: number; disabled?: boolean };
const publicEnvironment: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env;
const required = publicEnvironment.NEXT_PUBLIC_AUTH_CAPTCHA_REQUIRED === "true";
const siteKey = publicEnvironment.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function CaptchaChallenge({ onChange, resetKey, disabled }: Props) {
  const host = useRef<HTMLDivElement>(null); const widget = useRef<string | undefined>(undefined);
  const [unavailable, setUnavailable] = useState(required && !siteKey); const statusId = useId();
  useEffect(() => {
    if (!required) return;
    if (!siteKey) return;
    const mount = () => {
      if (!host.current || !window.turnstile || widget.current) return;
      widget.current = window.turnstile.render(host.current, {
        sitekey: siteKey, theme: "auto", callback: (token: string) => onChange(token), "expired-callback": () => onChange(""), "error-callback": () => { onChange(""); setUnavailable(true); },
      });
    };
    const script = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]');
    if (window.turnstile) { mount(); return () => { const current = widget.current; if (current && window.turnstile) window.turnstile.remove(current); widget.current = undefined; }; }
    const next = script ?? document.createElement("script");
    if (!script) { next.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; next.async = true; next.dataset.turnstile = "true"; document.head.append(next); }
    const ready = () => { mount(); };
    next.addEventListener("load", ready); next.addEventListener("error", () => setUnavailable(true));
    return () => { next.removeEventListener("load", ready); const current = widget.current; if (current && window.turnstile) window.turnstile.remove(current); widget.current = undefined; };
  }, [onChange, resetKey]);
  if (!required) return null;
  return <div className="grid gap-2" aria-live="polite"><div ref={host} aria-describedby={statusId} className={disabled ? "pointer-events-none opacity-60" : undefined} />{unavailable && <p id={statusId} role="alert" className="text-sm text-destructive">The security check is unavailable. Please refresh and try again.</p>}</div>;
}
