import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";

export async function GET(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return new NextResponse("Confirmation is temporarily unavailable.", { status: 503, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });

  const destination = (status: "confirmed" | "error") => {
    const url = new URL(status === "confirmed" ? "/onboarding" : "/register", origin);
    if (status === "error") url.searchParams.set("confirmation", status);
    return NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  };
  const codes = request.nextUrl.searchParams.getAll("code");
  if (request.nextUrl.searchParams.has("error") || codes.length !== 1 || !codes[0] || codes[0].length > 2048) return destination("error");

  try {
    const { supabase, applyTo } = createResponseClient(request);
    const { data, error } = await supabase.auth.exchangeCodeForSession(codes[0]);
    const verified = !error && Boolean(data.user?.email_confirmed_at);
    if (!verified) return destination("error");
    return applyTo(destination("confirmed"));
  } catch {
    return destination("error");
  }
}
