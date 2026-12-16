import { NextResponse, type NextRequest } from "next/server";
import { loginSchema } from "@/lib/auth/login";
import { trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";
import { captchaPolicy, captchaToken } from "@/lib/auth/captcha";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const failure = (status: number) => NextResponse.json({ message: "Unable to sign in. Check your details or try again." }, { status, headers });

export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return failure(503);
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return failure(403);
  const reader = request.body?.getReader();
  if (!reader) return failure(400);
  let input: unknown;
  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 4096) { await reader.cancel(); return failure(400); }
      chunks.push(part.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    input = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return failure(400); }
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return failure(400);
  const captcha = captchaPolicy();
  if (!captcha.valid) return failure(503);
  const token = captchaToken(parsed.data.captchaToken);
  if (captcha.enabled && !token) return failure(400);
  try {
    const { supabase, applyTo } = createResponseClient(request);
    const credentials = { ...parsed.data }; delete credentials.captchaToken;
    const { data, error } = await supabase.auth.signInWithPassword({ ...credentials, ...(token ? { options: { captchaToken: token } } : {}) });
    if (error) return failure(!error.status || error.status >= 500 ? 503 : 401);
    // Discard pending session cookies if the provider returns an unverified user.
    if (!data.session || !data.user?.email_confirmed_at) return failure(401);
    return applyTo(NextResponse.json({ message: "Signed in." }, { headers }));
  } catch { return failure(503); }
}
