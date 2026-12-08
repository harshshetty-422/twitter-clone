import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
export async function GET(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return new NextResponse("Recovery is temporarily unavailable.", { status: 503, headers });
  const destination = (path: string) => NextResponse.redirect(new URL(path, origin), { status: 303, headers });
  const codes = request.nextUrl.searchParams.getAll("code");
  if (request.nextUrl.searchParams.has("error") || codes.length !== 1 || !codes[0] || codes[0].length > 2048) return destination("/forgot-password?recovery=error");
  try {
    const { supabase, applyTo } = createResponseClient(request);
    const { data, error } = await supabase.auth.exchangeCodeForSession(codes[0]);
    if (error || !data.user?.email_confirmed_at || !data.session) return destination("/forgot-password?recovery=error");
    return applyTo(destination("/reset-password"));
  } catch { return destination("/forgot-password?recovery=error"); }
}
