import { z } from "zod";
import { emailSchema, passwordSchema } from "./registration";
import { captchaTokenSchema } from "./captcha";

export const recoveryRequestSchema = z.object({ email: emailSchema, captchaToken: captchaTokenSchema.optional() }).strict();
export const resetPasswordSchema = z.object({ password: passwordSchema, confirmPassword: z.string() }).strict().refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

// Limit the stream even if Content-Length is absent or inaccurate.
export async function readRecoveryJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const part = await reader.read(); if (part.done) break;
    size += part.value.byteLength;
    if (size > 4096) { await reader.cancel(); throw new Error("Body too large"); }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
