import { NextResponse, type NextRequest } from "next/server";
import { registrationSchema, trustedAuthOrigin } from "@/lib/auth/registration";
import { createResponseClient } from "@/lib/supabase/response-client";
import { captchaPolicy, captchaToken } from "@/lib/auth/captcha";

const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const genericSuccess = { message: "If this address is eligible, check your email for a confirmation link." };

export async function POST(request: NextRequest) {
  const origin = trustedAuthOrigin(process.env.AUTH_SITE_URL);
  if (!origin) return NextResponse.json({ message: "Registration is temporarily unavailable." }, { status: 503, headers: privateHeaders });
  if (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return NextResponse.json({ message: "Request could not be processed." }, { status: 403, headers: privateHeaders });
  }

  // Bound input even when Content-Length is missing or untrustworthy.
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ message: "Check your details and try again." }, { status: 400, headers: privateHeaders });
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return NextResponse.json({ message: "Check your details and try again." }, { status: 400, headers: privateHeaders });
    }
    chunks.push(part.value);
  }
  let input: unknown;
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    input = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return NextResponse.json({ message: "Check your details and try again." }, { status: 400, headers: privateHeaders });
  }
  const result = registrationSchema.safeParse(input);
  if (!result.success) return NextResponse.json({ message: "Check your details and try again." }, { status: 400, headers: privateHeaders });
  const captcha = captchaPolicy();
  if (!captcha.valid) return NextResponse.json({ message: "Registration is temporarily unavailable." }, { status: 503, headers: privateHeaders });
  const token = captchaToken(result.data.captchaToken);
  if (captcha.enabled && !token) return NextResponse.json({ message: "Complete the security check and try again." }, { status: 400, headers: privateHeaders });

  try {
    let restoreSignupCookies: (() => void) | undefined;
    const { supabase, applyTo } = createResponseClient(request, (restore) => { restoreSignupCookies = restore; });
    const { data, error } = await supabase.auth.signUp({
      email: result.data.email,
      password: result.data.password,
      options: { emailRedirectTo: `${origin}/auth/confirm`, ...(token ? { captchaToken: token } : {}) },
    });
    // Never deliver a session if confirmation was unexpectedly disabled.
    if (data.session) return NextResponse.json({ message: "Registration is temporarily unavailable." }, { status: 503, headers: privateHeaders });
    if (error && (!error.status || error.status >= 500)) {
      return applyTo(NextResponse.json({ message: "Registration is temporarily unavailable. Please try again later." }, { status: 503, headers: privateHeaders }));
    }
    // The SDK clears PKCE cookies on provider 4xx responses. Retain the same
    // pre-response verifier cookies as a successful signup so Set-Cookie does
    // not reveal whether an address already exists. No session is created.
    if (error) {
      if (!restoreSignupCookies) return NextResponse.json({ message: "Registration is temporarily unavailable." }, { status: 503, headers: privateHeaders });
      restoreSignupCookies();
    }
    // Uniform response for provider 4xx errors prevents account enumeration.
    return applyTo(NextResponse.json(genericSuccess, { headers: privateHeaders }));
  } catch {
    return NextResponse.json({ message: "Registration is temporarily unavailable. Please try again later." }, { status: 503, headers: privateHeaders });
  }
}
