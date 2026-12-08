import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { readRecoveryJson, resetPasswordSchema } from "@/lib/auth/recovery";
import { createResponseClient } from "@/lib/supabase/response-client";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const reply = (status: number, result: string) => NextResponse.json({ result }, { status, headers });
export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return reply(503, "unavailable");
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return reply(403, "invalid");
  let body: unknown;
  try { body = await readRecoveryJson(request); } catch { return reply(400, "invalid"); }
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) return reply(400, "invalid");
  try {
    const { supabase, applyTo } = createResponseClient(request);
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user || !user.email_confirmed_at || user.is_anonymous) return applyTo(reply(401, "unauthorized"));
    const { error: updateError } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (updateError) return applyTo(reply(400, "update_failed"));
    let revoked = false;
    try { revoked = !(await supabase.auth.signOut({ scope: "global" })).error; } catch { /* Report revocation as unconfirmed. */ }
    // Global sign-out retains local storage on failure; clear it even offline.
    if (!revoked) { try { await supabase.auth.signOut({ scope: "local" }); } catch { /* Local removal is best effort. */ } }
    return applyTo(reply(200, revoked ? "updated" : "updated_revocation_unconfirmed"));
  } catch { return reply(503, "unavailable"); }
}
