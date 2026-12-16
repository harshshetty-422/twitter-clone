import { z } from "zod";
import { captchaTokenSchema } from "./captcha";

export const emailSchema = z.string().trim().email("Enter a valid email address.").max(254);
export const passwordSchema = z.string()
    .refine((value) => value.isWellFormed(), "Enter a valid password.")
    .refine((value) => Array.from(value).length >= 8, "Use at least 8 characters.")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 UTF-8 bytes.");

export const registrationSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  captchaToken: captchaTokenSchema.optional(),
}).strict().refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords do not match.",
});

export type RegistrationValues = z.infer<typeof registrationSchema>;

// The deployment origin is configured by the operator, never taken from Host,
// forwarded headers or a request parameter.
export function trustedAuthOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if ((!local && url.protocol !== "https:") || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}
