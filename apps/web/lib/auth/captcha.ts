import { z } from "zod";

export const captchaTokenSchema = z.string().trim().min(1).max(4096);

/** Server-side policy: production must opt in explicitly, never silently bypass CAPTCHA. */
export function captchaPolicy(env = process.env) {
  const required = env.AUTH_CAPTCHA_REQUIRED === "true";
  const publicRequired = env.NEXT_PUBLIC_AUTH_CAPTCHA_REQUIRED === "true";
  const siteKey = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const configured = Boolean(siteKey && /^[0-9A-Za-z_-]{10,}$/.test(siteKey));
  if (env.NODE_ENV === "production" && (!required || !publicRequired || !configured)) return { enabled: false, valid: false } as const;
  if (required !== publicRequired || (required && !configured)) return { enabled: false, valid: false } as const;
  return { enabled: required, valid: true } as const;
}

export function captchaToken(value: unknown) {
  const parsed = captchaTokenSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
