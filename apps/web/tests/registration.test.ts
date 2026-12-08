import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { registrationSchema, trustedAuthOrigin } from "../lib/auth/registration";
import { POST } from "../app/api/auth/register/route";
import { GET } from "../app/auth/confirm/route";

const valid = { email: "person@example.test", password: "password123", confirmPassword: "password123" };

test("registration validation and trusted origins", () => {
  assert.equal(registrationSchema.safeParse(valid).success, true);
  assert.equal(registrationSchema.safeParse({ ...valid, email: "bad" }).success, false);
  assert.equal(registrationSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success, false);
  const accepts = (password: string) => registrationSchema.safeParse({ ...valid, password, confirmPassword: password }).success;
  assert.equal(accepts("😀".repeat(4)), false); // Four code points, not eight UTF-16 units.
  assert.equal(accepts("😀".repeat(8)), true);
  assert.equal(accepts("a".repeat(72)), true);
  assert.equal(accepts("a".repeat(73)), false);
  assert.equal(accepts("é".repeat(36)), true); // 72 UTF-8 bytes.
  assert.equal(accepts("é".repeat(37)), false);
  assert.equal(accepts("abcdefgh\ud800"), false);
  assert.equal(registrationSchema.safeParse({ ...valid, confirmPassword: "different" }).success, false);
  assert.equal(registrationSchema.safeParse({ ...valid, extra: "unexpected" }).success, false);
  assert.equal(trustedAuthOrigin("http://localhost:3000"), "http://localhost:3000");
  for (const origin of ["https://example.test/path", "https://example.test?next=x", "http://evil.test", "https://user:pass@example.test"]) assert.equal(trustedAuthOrigin(origin), null);
});

test("registration and confirmation use safe responses and fixed destinations", async (t) => {
  const names = ["AUTH_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const;
  const previous = names.map((name) => process.env[name]);
  const originalFetch = globalThis.fetch;
  process.env.AUTH_SITE_URL = "https://app.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  t.after(() => {
    globalThis.fetch = originalFetch;
    names.forEach((name, index) => { const value = previous[index]; if (value === undefined) delete process.env[name]; else process.env[name] = value; });
  });

  let mode: "success" | "duplicate" | "rate" | "service" | "session" | "confirm" | "unverified" | "expired" = "success";
  let calls = 0;
  const token = `${Buffer.from('{"alg":"HS256"}').toString("base64url")}.${Buffer.from('{"sub":"test","exp":4102444800}').toString("base64url")}.signature`;
  globalThis.fetch = async () => {
    calls++;
    if (mode === "duplicate") return Response.json({ msg: "User already registered" }, { status: 422 });
    if (mode === "rate") return Response.json({ msg: "email quota reached" }, { status: 429 });
    if (mode === "service") return Response.json({ msg: "service down" }, { status: 503 });
    if (mode === "expired") return Response.json({ msg: "expired code", error_code: "otp_expired" }, { status: 400 });
    if (mode === "session" || mode === "confirm" || mode === "unverified") return Response.json({ access_token: token, refresh_token: "synthetic-refresh", expires_in: 3600, token_type: "bearer", user: { id: "user", email_confirmed_at: mode === "unverified" ? null : "2026-01-01T00:00:00Z" } });
    return Response.json({ id: "user" });
  };
  const request = (body: unknown, origin = "https://app.example.test") => new NextRequest("https://app.example.test/api/auth/register", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const badOrigin = await POST(request(valid, "https://evil.test"));
  assert.equal(badOrigin.status, 403);
  assert.equal(calls, 0);
  const invalid = await POST(request({ ...valid, password: "short" }));
  assert.equal(invalid.status, 400);
  assert.equal(calls, 0);
  const malformed = await POST(new NextRequest("https://app.example.test/api/auth/register", {
    method: "POST", headers: { origin: "https://app.example.test", "content-type": "application/json" }, body: "{invalid",
  }));
  assert.equal(malformed.status, 400);
  assert.match(malformed.headers.get("cache-control") ?? "", /no-store/);
  const oversized = await POST(request({ ...valid, extra: "x".repeat(4096) }));
  assert.equal(oversized.status, 400);
  assert.equal(calls, 0);

  const success = await POST(request(valid));
  assert.equal(success.status, 200);
  assert.match(success.headers.get("cache-control") ?? "", /no-store/);
  assert.ok(success.headers.getSetCookie().some((value) => value.includes("code-verifier")));
  const verifierCookies = success.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const successBody = await success.json();
  mode = "confirm";
  const confirmation = await GET(new NextRequest("https://app.example.test/auth/confirm?code=synthetic&next=https://evil.test", { headers: { cookie: verifierCookies } }));
  assert.equal(confirmation.status, 303);
  assert.equal(confirmation.headers.get("location"), "https://app.example.test/onboarding");
  assert.match(confirmation.headers.get("cache-control") ?? "", /no-store/);
  assert.ok(confirmation.headers.getSetCookie().some((value) => value.includes("auth-token")));
  mode = "unverified";
  const unverified = await GET(new NextRequest("https://app.example.test/auth/confirm?code=synthetic", { headers: { cookie: verifierCookies } }));
  assert.equal(unverified.headers.get("location"), "https://app.example.test/register?confirmation=error");
  assert.equal(unverified.headers.getSetCookie().length, 0);
  mode = "expired";
  const expired = await GET(new NextRequest("https://app.example.test/auth/confirm?code=synthetic-expired", { headers: { cookie: verifierCookies } }));
  assert.equal(expired.headers.get("location"), "https://app.example.test/register?confirmation=error");
  assert.equal(expired.headers.getSetCookie().length, 0);
  assert.match(expired.headers.get("cache-control") ?? "", /no-store/);
  assert.equal((await expired.text()).includes("synthetic-expired"), false);
  mode = "duplicate";
  const duplicate = await POST(request(valid));
  assert.equal(duplicate.status, 200);
  assert.deepEqual(await duplicate.json(), successBody);
  const cookieShape = (response: Response) => response.headers.getSetCookie().map((value) => {
    const parts = value.split(";");
    return [parts[0]?.split("=")[0]?.replace(/-flow-[a-f0-9]{32}-/, "-flow-ID-"), ...parts.slice(1)].join(";");
  });
  assert.deepEqual(cookieShape(duplicate), cookieShape(success));
  mode = "rate";
  const rateLimited = await POST(request(valid));
  assert.equal(rateLimited.status, 200);
  assert.deepEqual(await rateLimited.json(), successBody);
  assert.deepEqual(cookieShape(rateLimited), cookieShape(success));
  mode = "service";
  const service = await POST(request(valid));
  assert.equal(service.status, 503);
  assert.equal((await service.text()).includes("service down"), false);
  mode = "session";
  const unexpectedSession = await POST(request(valid));
  assert.equal(unexpectedSession.status, 503);
  assert.equal(unexpectedSession.headers.getSetCookie().length, 0);

  const missing = await GET(new NextRequest("https://evil.test/auth/confirm?next=https://evil.test"));
  assert.equal(missing.status, 303);
  assert.equal(missing.headers.get("location"), "https://app.example.test/register?confirmation=error");
  assert.match(missing.headers.get("cache-control") ?? "", /no-store/);
  const duplicateCode = await GET(new NextRequest("https://app.example.test/auth/confirm?code=a&code=b"));
  assert.equal(duplicateCode.headers.get("location"), "https://app.example.test/register?confirmation=error");
});
