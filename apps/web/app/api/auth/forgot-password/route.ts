import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { readRecoveryJson, recoveryRequestSchema } from "@/lib/auth/recovery";
import { createResponseClient } from "@/lib/supabase/response-client";
import { captchaPolicy, captchaToken } from "@/lib/auth/captcha";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const reply = (status: number, message: string) => NextResponse.json({ message }, { status, headers });
export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return reply(503, "Recovery is temporarily unavailable.");
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return reply(403, "Request could not be processed.");
  let body: unknown;
  try { body = await readRecoveryJson(request); } catch { return reply(400, "Check your details and try again."); }
  const parsed = recoveryRequestSchema.safeParse(body);
  if (!parsed.success) return reply(400, "Check your details and try again.");
  const captcha = captchaPolicy();
  if (!captcha.valid) return reply(503, "Recovery is temporarily unavailable.");
  const token = captchaToken(parsed.data.captchaToken);
  if (captcha.enabled && !token) return reply(400, "Complete the security check and try again.");
  try {
    let restore: (() => void) | undefined;
    const { supabase, applyTo } = createResponseClient(request, (checkpoint) => { restore = checkpoint; }, "/auth/v1/recover");
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${origin}/auth/recovery`, ...(token ? { captchaToken: token } : {}) });
    // Keep the same verifier-cookie shape for provider errors as for success.
    if (error) { if (!restore) return reply(503, "Recovery is temporarily unavailable."); restore(); }
    return applyTo(reply(200, "If this address is eligible, check your email for a recovery link."));
  } catch { return reply(503, "Recovery is temporarily unavailable."); }
}
