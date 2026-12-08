import { NextResponse, type NextRequest } from "next/server";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const response = (status: number) => NextResponse.json({ message: status === 200 ? "Signed out." : "Sign out could not be confirmed. Please try again." }, { status, headers });

export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return response(503);
  if (request.headers.get("origin") !== origin) return response(403);
  let applyTo: ReturnType<typeof createResponseClient>["applyTo"] | undefined;
  try {
    const client = createResponseClient(request);
    applyTo = client.applyTo;
    const { error } = await client.supabase.auth.signOut({ scope: "local" });
    return applyTo(response(error ? 503 : 200));
  } catch {
    return applyTo ? applyTo(response(503)) : response(503);
  }
}
