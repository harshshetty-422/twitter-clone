import { z } from "zod";

// Exactly the Unicode White_Space set used by private.has_text in the migration.
const whitespaceOnly = /^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u;
export const onboardingSchema = z.object({
  username: z.string().regex(/^[a-z0-9_]{3,15}$(?![\s\S])/, "Use 3-15 lowercase letters, numbers or underscores."),
  displayName: z.string().refine((v) => v.isWellFormed() && !v.includes("\0") && Array.from(v).length >= 1 && Array.from(v).length <= 50 && !whitespaceOnly.test(v), "Enter a display name of 1-50 characters containing visible text."),
}).strict();
export type OnboardingValues = z.infer<typeof onboardingSchema>;
