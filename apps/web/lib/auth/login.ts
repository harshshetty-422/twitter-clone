import { z } from "zod";
import { captchaTokenSchema } from "./captcha";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Enter your password.")
    .refine((value) => value.isWellFormed(), "Enter a valid password.")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Enter a valid password."),
  captchaToken: captchaTokenSchema.optional(),
}).strict();
export type LoginValues = z.infer<typeof loginSchema>;
