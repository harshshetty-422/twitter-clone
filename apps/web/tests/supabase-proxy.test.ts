import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { validatePublicSupabaseConfig } from "../lib/supabase/config";
import { createSessionCookieAdapter, updateSession } from "../lib/supabase/proxy";

test("successive cookie writes retain options, cache headers and request cookies", async () => {
  const request = new NextRequest("https://example.test/", {
    headers: { cookie: "existing=value" },
  });
  const adapter = createSessionCookieAdapter(request);
  assert.ok(adapter.cookies.setAll);

  await adapter.cookies.setAll(
    [{ name: "session", value: "first", options: { path: "/", httpOnly: true, secure: true, sameSite: "lax" } }],
    { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0", Expires: "0", Pragma: "no-cache" },
  );
  await adapter.cookies.setAll(
    [{ name: "verifier", value: "second", options: { path: "/" } }],
    {},
  );

  const response = adapter.response();
  assert.equal(response.cookies.get("session")?.value, "first");
  assert.equal(response.cookies.get("session")?.httpOnly, true);
  assert.equal(response.cookies.get("session")?.secure, true);
  assert.equal(response.cookies.get("verifier")?.value, "second");
  assert.equal(response.headers.get("cache-control"), "private, no-cache, no-store, must-revalidate, max-age=0");
  assert.equal(response.headers.get("expires"), "0");
  assert.equal(response.headers.get("pragma"), "no-cache");
  assert.match(response.headers.get("x-middleware-request-cookie") ?? "", /session=first/);
  assert.match(response.headers.get("x-middleware-request-cookie") ?? "", /verifier=second/);
  assert.match(response.headers.get("x-middleware-request-cookie") ?? "", /existing=value/);
});

test("responses remain private and non-cacheable without a refresh", () => {
  const adapter = createSessionCookieAdapter(new NextRequest("https://example.test/"));
  assert.equal(adapter.response().headers.get("cache-control"), "private, no-store");
});

test("invalid public configuration is rejected without exposing its value", () => {
  assert.equal(validatePublicSupabaseConfig(undefined, undefined), null);
  assert.equal(validatePublicSupabaseConfig("not-a-url", "sb_publishable_example"), null);
  assert.equal(validatePublicSupabaseConfig("http://example.test", "sb_publishable_example"), null);
  assert.equal(validatePublicSupabaseConfig("https://example.test", "sb_secret_example"), null);
  assert.equal(validatePublicSupabaseConfig("https://example.test", "your-publishable-key"), null);
  assert.deepEqual(validatePublicSupabaseConfig("https://example.test", "sb_publishable_example"), {
    url: "https://example.test",
    publishableKey: "sb_publishable_example",
  });
});

test("invalid configuration leaves a public route available and non-cacheable", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "invalid";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "invalid";
    const response = await updateSession(new NextRequest("https://example.test/"));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("x-middleware-next"), "1");
  } finally {
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalKey;
  }
});
