import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { app as productionApp } from "../src/app.js";
import { restrictedCors } from "../src/middleware/cors.js";
import { createProfilesRouter } from "../src/routes/profiles.js";
import { handleApiError } from "../src/middleware/errors.js";

test("restricted CORS validates origins and preflights without bypassing auth", async (t) => {
  const previousOrigin = process.env.FRONTEND_ORIGIN; const previousEnv = process.env.NODE_ENV;
  const id = "11111111-1111-4111-8111-111111111111";
  const supabase = { from: (table: string) => table === "profiles" ? { select: () => ({ eq: (field: string) => ({ maybeSingle: async () => ({ data: field === "id" ? { id } : { id, username: "alex", display_name: "Alex", bio: null, avatar_url: null }, error: null }) }) }) } : { select: () => ({ eq: async () => ({ count: 0, error: null }) }) } } as unknown as SupabaseClient;
  const auth: RequestHandler = (req, res, next) => { if (req.get("authorization") !== "Bearer fake.token.value") { res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }); return; } req.auth = { userId: id, emailVerified: true, supabase }; next(); };
  const app = express(); app.use(restrictedCors); app.use(express.json()); app.use("/api/profiles", createProfilesRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string"); const base = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); if (previousOrigin === undefined) delete process.env.FRONTEND_ORIGIN; else process.env.FRONTEND_ORIGIN = previousOrigin; if (previousEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previousEnv; });
  const preflight = (origin: string, method = "PATCH", requestedHeaders = "Authorization, Content-Type") => fetch(`${base}/api/profiles/me`, { method: "OPTIONS", headers: { origin, "access-control-request-method": method, "access-control-request-headers": requestedHeaders } });
  process.env.NODE_ENV = "development"; delete process.env.FRONTEND_ORIGIN;
  await t.test("allowed development origin and unauthenticated preflight", async () => {
    const response = await preflight("http://localhost:3000"); assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
    assert.equal(response.headers.get("access-control-allow-methods"), "GET, PATCH, POST, PUT, DELETE, OPTIONS");
    assert.equal(response.headers.get("access-control-allow-headers"), "Authorization, Content-Type, Idempotency-Key");
    assert.equal((await preflight("http://localhost:3000", "POST", "Authorization, Content-Type, Idempotency-Key")).status, 204);
    assert.equal((await preflight("http://localhost:3000", "DELETE", "Authorization")).status, 204);
    assert.equal((await preflight("http://localhost:3000", "PUT", "Authorization")).status, 204);
    assert.equal(response.headers.get("access-control-allow-credentials"), null);
    for (const name of ["origin", "access-control-request-method", "access-control-request-headers"]) assert.ok(response.headers.get("vary")?.toLowerCase().includes(name));
  });
  await t.test("authenticated and error responses retain CORS headers", async () => {
    const headers = { origin: "http://localhost:3000", authorization: "Bearer fake.token.value" };
    const ok = await fetch(`${base}/api/profiles/alex`, { headers }); assert.equal(ok.status, 200); assert.equal(ok.headers.get("access-control-allow-origin"), headers.origin);
    const bad = await fetch(`${base}/api/profiles/alex`, { headers: { origin: headers.origin } }); assert.equal(bad.status, 401); assert.equal(bad.headers.get("access-control-allow-origin"), headers.origin);
    const invalid = await fetch(`${base}/api/profiles/me`, { method: "PATCH", headers: { ...headers, "content-type": "application/json" }, body: "{" }); assert.equal(invalid.status, 400); assert.equal(invalid.headers.get("access-control-allow-origin"), headers.origin);
  });
  await t.test("disallowed, lookalike and null origins are rejected", async () => {
    for (const origin of ["https://evil.example", "http://localhost:3000.evil.example", "null"]) { const response = await preflight(origin); assert.equal(response.status, 403); assert.equal(response.headers.get("access-control-allow-origin"), null); }
  });
  await t.test("unsupported preflight methods and headers are rejected", async () => {
    for (const response of [await preflight("http://localhost:3000", "TRACE"), await preflight("http://localhost:3000", "GET", "Authorization, X-Evil")]) { assert.equal(response.status, 403); assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000"); }
  });
  await t.test("production requires a valid explicit origin", async () => {
    process.env.NODE_ENV = "production";
    for (const value of [undefined, "*", "http://localhost:3000", "https://site.example/path", "https://user:pass@site.example"]) {
      if (value === undefined) delete process.env.FRONTEND_ORIGIN; else process.env.FRONTEND_ORIGIN = value;
      const response = await preflight("https://site.example"); assert.equal(response.status, 503); assert.equal(response.headers.get("access-control-allow-origin"), null);
    }
    process.env.FRONTEND_ORIGIN = "https://site.example";
    assert.equal((await preflight("https://site.example")).status, 204);
    assert.equal((await preflight("https://site.example.evil.test")).status, 403);
  });
  await t.test("requests without Origin preserve health and authentication", async () => {
    delete process.env.FRONTEND_ORIGIN;
    const noOrigin = await fetch(`${base}/api/profiles/alex`, { headers: { authorization: "Bearer fake.token.value" } }); assert.equal(noOrigin.status, 200); assert.equal(noOrigin.headers.get("access-control-allow-origin"), null);
    assert.equal((await fetch(`${base}/api/profiles/alex`)).status, 401);
    const realServer = createServer(productionApp).listen(0, "127.0.0.1"); await once(realServer, "listening");
    const realAddress = realServer.address(); assert.ok(realAddress && typeof realAddress !== "string");
    try {
      const url = `http://127.0.0.1:${realAddress.port}`;
      assert.equal((await fetch(`${url}/health`)).status, 200); assert.equal((await fetch(`${url}/api/profiles/alex`)).status, 401);
      process.env.NODE_ENV = "development";
      const preflightResponse = await fetch(`${url}/api/profiles/alex`, { method: "OPTIONS", headers: { origin: "http://localhost:3000", "access-control-request-method": "GET", "access-control-request-headers": "authorization" } });
      assert.equal(preflightResponse.status, 204); assert.equal(preflightResponse.headers.get("access-control-allow-origin"), "http://localhost:3000");
      const protectedResponse = await fetch(`${url}/api/profiles/alex`, { headers: { origin: "http://localhost:3000" } });
      assert.equal(protectedResponse.status, 401); assert.equal(protectedResponse.headers.get("access-control-allow-origin"), "http://localhost:3000");
    }
    finally { realServer.close(); await once(realServer, "close"); }
  });
});
