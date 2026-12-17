"use client";

import { useEffect, useId, useRef, useState } from "react";

declare global {
  interface Window { turnstile?: { render: (element: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void }; }
}

// Next.js replaces these exact public environment references in client bundles.
export const captchaRequired = process.env.NEXT_PUBLIC_AUTH_CAPTCHA_REQUIRED === "true";
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
const validSiteKey = Boolean(siteKey && /^[0-9A-Za-z_-]{10,}$/.test(siteKey));
type Props = { onChange: (value: string) => void; resetKey: number; disabled?: boolean };

export function CaptchaChallenge({ onChange, resetKey, disabled }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [retry, setRetry] = useState(0);
  const statusId = useId();

  useEffect(() => {
    if (!captchaRequired || !validSiteKey) return;
    let active = true;
    let widget: string | undefined;
    let script: HTMLScriptElement | null = null;
    const fail = () => { if (active) { onChange(""); setUnavailable(true); } };
    const mount = () => {
      if (!active || !host.current || widget !== undefined) return;
      if (!window.turnstile) { fail(); return; }
      try {
        widget = window.turnstile.render(host.current, {
          sitekey: siteKey, theme: "auto",
          callback: (token: string) => { if (active) { setUnavailable(false); onChange(token); } },
          "expired-callback": () => { if (active) onChange(""); },
          "error-callback": fail,
        });
        if (!widget) { widget = undefined; fail(); return; }
        setUnavailable(false);
      } catch { fail(); }
    };
    if (window.turnstile) mount();
    else {
      script = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]');
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true; script.dataset.turnstile = "true";
        script.addEventListener("load", mount); script.addEventListener("error", fail);
        document.head.append(script);
      } else { script.addEventListener("load", mount); script.addEventListener("error", fail); }
    }
    return () => {
      active = false;
      script?.removeEventListener("load", mount); script?.removeEventListener("error", fail);
      if (widget !== undefined) { try { window.turnstile?.remove(widget); } catch { /* Already removed by provider. */ } }
    };
  }, [onChange, resetKey, retry]);

  if (!captchaRequired) return null;
  return <div className="grid gap-2" aria-live="polite">
    <div ref={host} aria-describedby={statusId} className={disabled ? "pointer-events-none opacity-60" : undefined} />
    {(!validSiteKey || unavailable) && <p id={statusId} role="alert" className="text-sm text-destructive">The security check is unavailable. Please try again.</p>}
    {validSiteKey && unavailable && <button type="button" disabled={disabled} className="text-sm underline" onClick={() => {
      const script = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]');
      if (!window.turnstile) script?.remove();
      setUnavailable(false); setRetry((value) => value + 1);
    }}>Retry security check</button>}
  </div>;
}
