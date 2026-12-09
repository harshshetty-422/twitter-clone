import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { app as baseApp } from "../src/app.js";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { getSupabaseConfig } from "../src/config/supabase.js";

const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
const tokenA = "aaa.bbb.ccc";
const tokenB = "ddd.eee.fff";
const observed: { path: string; authorization: string | null }[] = [];

const fakeSupabaseFetch: typeof fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const authorization = new Headers(init?.headers).get("authorization");
  observed.push({ path: url.pathname, authorization });
  if (authorization === "Bearer net.err.token") throw new Error("synthetic network failure");
  if (authorization === "Bearer svc.err.token") {
    return Response.json({ msg: "temporarily unavailable" }, { status: 503 });
  }
  if (authorization === "Bearer rate.err.token") {
    return Response.json({ msg: "rate limited" }, { status: 429 });
  }
  if (authorization === "Bearer key.err.token") {
    return Response.json({ message: "invalid key", code: "invalid_api_key" }, { status: 401, headers: { "X-Supabase-Api-Version": "2024-01-01" } });
  }
  if (authorization === "Bearer anon.anon.anon") {
    return Response.json({ id: "anonymous", is_anonymous: true });
  }
  if (authorization !== `Bearer ${tokenA}` && authorization !== `Bearer ${tokenB}`) {
    return Response.json({ msg: "invalid or expired token" }, { status: 401 });
  }
  if (url.pathname.endsWith("/user")) {
    return Response.json({ id: authorization === `Bearer ${tokenA}` ? "verified-a" : "verified-b", aud: "authenticated", role: "authenticated", is_anonymous: false });
  }
  return Response.json([]);
};

test("authentication middleware verifies identity and isolates requests", async (t) => {
  const app = express();
  const auth = createAuthMiddleware({
    getConfig: () => config,
    createClient: (settings, token) => createRequestSupabaseClient(settings, token, fakeSupabaseFetch),
  });
  app.get("/protected", auth, async (request, response) => {
    assert.ok(request.auth);
    const { error } = await request.auth.supabase.from("profiles").select("id");
    if (error) throw error;
    response.json({ userId: request.auth.userId });
  });
  app.get("/bad-config", createAuthMiddleware({ getConfig: () => null, createClient: createRequestSupabaseClient }), (_request, response) => response.sendStatus(204));
  app.use(baseApp);

  const server = createServer(app).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });

  await t.test("health remains public", async () => {
    const response = await fetch(`${origin}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok", service: "twitter-clone-api" });
  });
  await t.test("missing and malformed headers fail before contacting Auth", async () => {
    const before = observed.length;
    for (const header of [undefined, "Basic abc", "Bearer invalid", "Bearer a.b.c extra"]) {
      const response = await fetch(`${origin}/protected`, header ? { headers: { authorization: header } } : {});
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { error: { code: "UNAUTHORIZED", message: "Authentication required" } });
    }
    assert.equal(observed.length, before);
  });
  await t.test("invalid and expired tokens are rejected", async () => {
    for (const token of ["bad.bad.bad", "exp.exp.exp", "anon.anon.anon"]) {
      const response = await fetch(`${origin}/protected`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 401);
      assert.equal(JSON.stringify(await response.json()).includes(token), false);
    }
  });
  await t.test("service, network, rate-limit and API-key errors are not called invalid credentials", async () => {
    for (const token of ["svc.err.token", "net.err.token", "rate.err.token", "key.err.token"]) {
      const response = await fetch(`${origin}/protected`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 503);
      assert.equal(JSON.stringify(await response.json()).includes(token), false);
    }
  });
  await t.test("missing configuration fails closed", async () => {
    const response = await fetch(`${origin}/bad-config`, { headers: { authorization: `Bearer ${tokenA}` } });
    assert.equal(response.status, 500);
  });
  await t.test("concurrent callers use verified identities and their own tokens for database requests", async () => {
    observed.length = 0;
    const responses = await Promise.all([tokenA, tokenB].map((token) =>
      fetch(`${origin}/protected`, { headers: { authorization: `Bearer ${token}` } }),
    ));
    assert.deepEqual(await Promise.all(responses.map((response) => response.json())), [{ userId: "verified-a" }, { userId: "verified-b" }]);
    const databaseRequests = observed.filter((entry) => entry.path === "/rest/v1/profiles");
    assert.deepEqual(databaseRequests.map((entry) => entry.authorization).sort(), [`Bearer ${tokenA}`, `Bearer ${tokenB}`].sort());
  });
});

test("configuration rejects missing, insecure and privileged credentials", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  try {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    assert.equal(getSupabaseConfig(), null);
    process.env.SUPABASE_URL = "http://example.test";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    assert.equal(getSupabaseConfig(), null);
    process.env.SUPABASE_URL = "https://example.test";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_secret_test";
    assert.equal(getSupabaseConfig(), null);
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    assert.deepEqual(getSupabaseConfig(), config);
  } finally {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = originalKey;
  }
});
