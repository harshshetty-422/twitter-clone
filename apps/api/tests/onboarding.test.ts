import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { app as baseApp } from "../src/app.js";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { requireOnboarding } from "../src/middleware/onboarding.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";

test("onboarding authorization uses verified caller identity and caller-scoped RLS", async (t) => {
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const observed: { token: string | null; id: string | null }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const token = new Headers(init?.headers).get("authorization");
    if (url.pathname.endsWith("/user")) {
      if (token === "Bearer bad.bad.bad") return Response.json({ message: "invalid" }, { status: 401 });
      if (token === "Bearer svc.svc.svc") return Response.json({ message: "unavailable" }, { status: 503 });
      if (token === "Bearer anon.anon.anon") return Response.json({ id: "anon", is_anonymous: true });
      const suffix = token === "Bearer bbb.bbb.bbb" ? "b" : token === "Bearer missing.missing.missing" ? "missing" : token === "Bearer fail.fail.fail" ? "fail" : "a";
      return Response.json({ id: `verified-${suffix}`, email: "person@example.test", email_confirmed_at: token === "Bearer unverified.unverified.unverified" ? null : "date", is_anonymous: false });
    }
    observed.push({ token, id: url.searchParams.get("id") });
    if (token === "Bearer fail.fail.fail") return Response.json({ message: "private upstream error" }, { status: 503 });
    if (token === "Bearer missing.missing.missing") return Response.json([]);
    return Response.json([{ id: token === "Bearer bbb.bbb.bbb" ? "verified-b" : "verified-a" }]);
  };
  const app = express();
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  app.get("/test-protected", auth, requireOnboarding, (request, response) => response.json({ id: request.auth?.userId }));
  app.get("/test-guard-alone", requireOnboarding, (_request, response) => response.sendStatus(204));
  app.use(baseApp);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string"); const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });
  const call = (token?: string, query = "") => fetch(`${origin}/test-protected${query}`, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  assert.equal((await fetch(`${origin}/health`)).status, 200);
  assert.equal((await fetch(`${origin}/test-guard-alone`)).status, 401);
  assert.equal((await call()).status, 401);
  for (const token of ["bad.bad.bad", "anon.anon.anon"]) assert.equal((await call(token)).status, 401);
  assert.equal((await call("svc.svc.svc")).status, 503);
  const before = observed.length;
  assert.equal((await call("unverified.unverified.unverified")).status, 403); assert.equal(observed.length, before);
  assert.equal((await call("missing.missing.missing")).status, 403);
  const failed = await call("fail.fail.fail"); assert.equal(failed.status, 503); assert.equal((await failed.text()).includes("private upstream error"), false);
  observed.length = 0;
  const results = await Promise.all(["aaa.aaa.aaa", "bbb.bbb.bbb"].map((token) => call(token, "?userId=attacker")));
  assert.deepEqual(await Promise.all(results.map((r) => r.json())), [{ id: "verified-a" }, { id: "verified-b" }]);
  assert.deepEqual(observed.sort((a, b) => (a.token ?? "").localeCompare(b.token ?? "")), [
    { token: "Bearer aaa.aaa.aaa", id: "eq.verified-a" },
    { token: "Bearer bbb.bbb.bbb", id: "eq.verified-b" },
  ]);
});
