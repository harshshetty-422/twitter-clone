import { NextResponse, type NextRequest } from "next/server";
import { onboardingSchema } from "@/lib/auth/onboarding";
import { getOnboardingStatus } from "@/lib/auth/onboarding-status";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const reply = (status: number, message: string) => NextResponse.json({ message }, { status, headers });
export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return reply(503, "Onboarding is temporarily unavailable.");
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return reply(403, "Request could not be processed.");
  const reader = request.body?.getReader();
  if (!reader) return reply(400, "Check your details and try again.");
  let input: unknown;
  try {
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > 4096) { await reader.cancel(); return reply(400, "Check your details and try again."); }
      chunks.push(part.value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    input = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return reply(400, "Check your details and try again."); }
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return reply(400, "Check your details and try again.");
  try {
    const { supabase, applyTo } = createResponseClient(request);
    const status = await getOnboardingStatus(supabase);
    if (status === "unauthenticated") return applyTo(reply(401, "Sign in with a verified email to continue."));
    if (status === "unavailable") return applyTo(reply(503, "Onboarding is temporarily unavailable."));
    if (status === "complete") return applyTo(reply(200, "Profile already completed."));
    const { error } = await supabase.rpc("complete_onboarding", { p_username: parsed.data.username, p_display_name: parsed.data.displayName });
    if (error?.code === "23505") return applyTo(reply(409, "Username is unavailable or your profile is already complete."));
    if (error) return applyTo(reply(503, "Onboarding is temporarily unavailable."));
    return applyTo(reply(200, "Profile completed."));
  } catch { return reply(503, "Onboarding is temporarily unavailable."); }
}
