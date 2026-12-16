import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { requirePublicSupabaseConfig } from "@/lib/supabase/config";
import { createResponseClient } from "@/lib/supabase/response-client";
import { oauthRateLimit, oauthRequestSource } from "@/lib/auth/oauth-rate-limit";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return new NextResponse("Sign-in is temporarily unavailable.", { status: 503, headers });
  if (request.headers.get("origin") !== origin) return new NextResponse("Request could not be processed.", { status: 403, headers });
  const limit = oauthRateLimit.consume(oauthRequestSource(request.headers.get("x-forwarded-for")));
  if (!limit.allowed) return new NextResponse("Please try again later.", { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSeconds) } });

  const failure = () => NextResponse.redirect(new URL("/register?confirmation=error", origin), { status: 303, headers });
  try {
    const { supabase, applyTo } = createResponseClient(request);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/confirm`, scopes: "openid email profile" },
    });
    if (error || !data.url) return failure();
    const destination = new URL(data.url);
    const authOrigin = new URL(requirePublicSupabaseConfig().url).origin;
    if (destination.origin !== authOrigin || destination.pathname !== "/auth/v1/authorize" || destination.username || destination.password || destination.hash || destination.searchParams.get("provider") !== "google" || destination.searchParams.get("redirect_to") !== `${origin}/auth/confirm`) return failure();
    return applyTo(NextResponse.redirect(destination, { status: 303, headers }));
  } catch { return failure(); }
}
