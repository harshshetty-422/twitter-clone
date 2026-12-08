import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest, NextResponse } from "next/server";
import { createResponseCookieAdapter } from "../lib/supabase/response-cookies";

test("successive writes preserve all cookies, options and SDK cache headers", async () => {
  const adapter = createResponseCookieAdapter(new NextRequest("https://example.test", { headers: { cookie: "existing=original" } }));
  assert.ok(adapter.cookies.setAll);
  await adapter.cookies.setAll([{ name: "session", value: "one", options: { path: "/", httpOnly: true, secure: true, sameSite: "lax" } }], {
    "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0", Expires: "0", Pragma: "no-cache",
  });
  await adapter.cookies.setAll([{ name: "verifier", value: "two", options: { path: "/" } }], {});
  assert.deepEqual(await adapter.cookies.getAll(), [
    { name: "existing", value: "original" }, { name: "session", value: "one" }, { name: "verifier", value: "two" },
  ]);
  const response = NextResponse.redirect("https://example.test/done");
  response.cookies.set("existing-response", "keep");
  const result = adapter.applyTo(response);
  const setCookies = result.headers.getSetCookie();
  assert.equal(setCookies.length, 3);
  assert.ok(setCookies.some((value) => value.includes("existing-response=keep")));
  assert.ok(setCookies.some((value) => value.includes("session=one") && value.includes("HttpOnly") && value.includes("Secure") && value.includes("SameSite=Lax")));
  assert.ok(setCookies.some((value) => value.includes("verifier=two")));
  assert.equal(result.headers.get("location"), "https://example.test/done");
  assert.equal(result.headers.get("cache-control"), "private, no-cache, no-store, must-revalidate, max-age=0");
  assert.equal(result.headers.get("expires"), "0");
  assert.equal(result.headers.get("pragma"), "no-cache");
});

test("deletions clear the request view and emit deletion cookies", async () => {
  const adapter = createResponseCookieAdapter(new NextRequest("https://example.test", { headers: { cookie: "session=old" } }));
  assert.ok(adapter.cookies.setAll);
  await adapter.cookies.setAll([{ name: "session", value: "", options: { path: "/", maxAge: 0 } }], {});
  assert.deepEqual(await adapter.cookies.getAll(), []);
  const response = adapter.applyTo(NextResponse.json({ ok: true }));
  assert.match(response.headers.getSetCookie()[0] ?? "", /session=; Max-Age=0/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("cookies with the same name at different paths are retained", async () => {
  const adapter = createResponseCookieAdapter(new NextRequest("https://example.test"));
  assert.ok(adapter.cookies.setAll);
  await adapter.cookies.setAll([
    { name: "session", value: "", options: { path: "/old", maxAge: 0 } },
    { name: "session", value: "new", options: { path: "/" } },
  ], {});
  const cookies = adapter.applyTo(NextResponse.json({ ok: true })).headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.ok(cookies.some((value) => value.includes("Path=/old") && value.includes("Max-Age=0")));
  assert.ok(cookies.some((value) => value.includes("session=new") && value.includes("Path=/")));
});

test("cacheable headers are overridden and finalized adapters cannot write again", async () => {
  const adapter = createResponseCookieAdapter(new NextRequest("https://example.test"));
  assert.ok(adapter.cookies.setAll);
  await adapter.cookies.setAll([], { "Cache-Control": "public, max-age=300" });
  const response = adapter.applyTo(NextResponse.json({ ok: true }));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.throws(() => adapter.applyTo(response), /already been finalized/);
  assert.throws(() => adapter.cookies.setAll?.([], {}), /already been finalized/);
});

test("a checkpoint restores pre-response cookies after provider cleanup", async () => {
  const adapter = createResponseCookieAdapter(new NextRequest("https://example.test", { headers: { cookie: "existing=session" } }));
  assert.ok(adapter.cookies.setAll);
  await adapter.cookies.setAll([{ name: "verifier", value: "synthetic", options: { path: "/" } }], { Pragma: "no-cache" });
  const restore = adapter.checkpoint();
  await adapter.cookies.setAll([{ name: "verifier", value: "", options: { path: "/", maxAge: 0 } }], {});
  restore();
  assert.deepEqual(await adapter.cookies.getAll(), [{ name: "existing", value: "session" }, { name: "verifier", value: "synthetic" }]);
  const response = adapter.applyTo(NextResponse.json({ ok: true }));
  assert.deepEqual(response.headers.getSetCookie().map((value) => value.split(";")[0]), ["verifier=synthetic"]);
  assert.equal(response.headers.get("pragma"), "no-cache");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.throws(restore, /already been finalized/);
});
