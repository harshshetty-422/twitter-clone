import assert from "node:assert/strict";
import test from "node:test";
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { updateSession } from "../lib/supabase/proxy";
import { getProtectedPageAccess } from "../lib/auth/guards";

test("request-scoped refresh, forwarded cookies, failures and concurrent isolation", async (t) => {
  const names = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const;
  const previous = names.map((name) => process.env[name]);
  const originalFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  t.after(() => { globalThis.fetch = originalFetch; names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i]; }); });
  const jwt = (id: string, exp: number) => `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: id, exp, iat: exp - 3600 })).toString("base64url")}.synthetic`;
  const now = Math.floor(Date.now() / 1000);
  const sessionCookie = (id: string, expired: boolean, refresh = `refresh-${id}`) => {
    const session = { access_token: jwt(id, expired ? now - 60 : now + 3600), refresh_token: refresh, expires_at: expired ? now - 60 : now + 3600, expires_in: 3600, token_type: "bearer", user: { id, email: `${id}@example.test`, email_confirmed_at: "date" } };
    return `sb-project-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  };
  let refreshCalls = 0;
  let authUnavailable = false;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/token")) {
      refreshCalls++;
      const body = JSON.parse(String(init?.body)) as { refresh_token: string };
      if (body.refresh_token === "revoked") return Response.json({ error: "invalid_grant", error_code: "refresh_token_not_found" }, { status: 400 });
      const id = body.refresh_token.replace("refresh-", "");
      return Response.json({ access_token: jwt(id, now + 3600), refresh_token: `new-${id}`, expires_in: 3600, token_type: "bearer", user: { id, email: `${id}@example.test`, email_confirmed_at: "date" } });
    }
    const authorization = new Headers(init?.headers).get("authorization") ?? "";
    const encoded = authorization.split(".")[1] ?? "";
    const id = JSON.parse(Buffer.from(encoded, "base64url").toString()) as { sub: string };
    if (url.pathname.endsWith("/user")) return authUnavailable ? Response.json({ error: "temporarily unavailable" }, { status: 503 }) : Response.json({ id: id.sub, email: `${id.sub}@example.test`, email_confirmed_at: "date", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json([{ id: id.sub }]);
    throw new Error("Unexpected synthetic request");
  };
  const proxy = (cookie: string) => updateSession(new NextRequest("https://app.example.test/", { headers: { cookie } }));
  const downstream = async (cookie: string) => {
    const request = new NextRequest("https://app.example.test/", { headers: { cookie } });
    const client = createServerClient("https://project.example.test", "sb_publishable_test", { cookies: { getAll: () => request.cookies.getAll(), setAll: () => { throw new Error("Unexpected downstream cookie write"); } } });
    return getProtectedPageAccess(async () => client);
  };
  const validCookie = sessionCookie("persist", false);
  const valid = await proxy(validCookie);
  assert.equal(await downstream(valid.headers.get("x-middleware-request-cookie") ?? validCookie), "authorized");
  const validAgain = await proxy(validCookie);
  assert.equal(await downstream(validAgain.headers.get("x-middleware-request-cookie") ?? validCookie), "authorized");
  assert.equal(refreshCalls, 0);
  assert.match(valid.headers.get("cache-control") ?? "", /private.*no-store/);
  const refreshed = await proxy(sessionCookie("alice", true));
  const forwarded = refreshed.headers.get("x-middleware-request-cookie") ?? "";
  assert.ok(forwarded.includes("sb-project-auth-token="));
  assert.notEqual(forwarded, sessionCookie("alice", true));
  assert.equal(await downstream(forwarded), "authorized");
  assert.ok(refreshed.headers.getSetCookie().some((value) => value.includes("sb-project-auth-token=")));
  const browserCookie = refreshed.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  assert.equal(await downstream(browserCookie), "authorized");
  assert.match(refreshed.headers.get("cache-control") ?? "", /private.*no-store/);
  const denied = await proxy(sessionCookie("bad", true, "revoked"));
  assert.notEqual(await downstream(denied.headers.get("x-middleware-request-cookie") ?? ""), "authorized");
  authUnavailable = true;
  assert.equal(await downstream(validCookie), "unavailable");
  authUnavailable = false;
  const [alice, bob] = await Promise.all([proxy(sessionCookie("alice", true)), proxy(sessionCookie("bob", true))]);
  for (const [response, own, other] of [[alice, "alice", "bob"], [bob, "bob", "alice"]] as const) {
    const outgoing = response.headers.get("x-middleware-request-cookie") ?? "";
    const decoded = Buffer.from(outgoing.split("base64-")[1] ?? "", "base64url").toString();
    assert.ok(decoded.includes(`new-${own}`)); assert.ok(!decoded.includes(`new-${other}`));
    assert.equal(await downstream(outgoing), "authorized");
  }
});
