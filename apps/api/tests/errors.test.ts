import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { z } from "zod";
import type { ApiError, ApiPaginated, ApiSuccess } from "@twitter-clone/shared";
import { app as baseApp } from "../src/app.js";
import { handleApiError, sendApiError } from "../src/middleware/errors.js";

test("response conventions, validation and sanitized unexpected errors", async (t) => {
  const app = express();
  app.use(express.json());
  app.get("/success", (_req, res) => {
    const body: ApiSuccess<string> = { data: "ok" };
    const page: ApiPaginated<string> = { data: { items: [body.data], nextCursor: null } };
    res.json(page);
  });
  const codes = ["INVALID_REQUEST", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT", "RATE_LIMITED", "INTERNAL_ERROR", "SERVICE_UNAVAILABLE"] as const;
  codes.forEach((code) => app.get(`/error/${code}`, (_req, res) => { sendApiError(res, code); }));
  app.post("/validate", (req, res) => { z.object({ name: z.string().min(3, "private secret") }).parse(req.body); res.sendStatus(204); });
  app.get("/unexpected", () => { throw new Error("sensitive internal detail"); });
  app.use(handleApiError);
  app.use(baseApp);
  const server = createServer(app).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  t.after(async () => { server.close(); await once(server, "close"); });
  assert.deepEqual(await (await fetch(`${origin}/success`)).json(), { data: { items: ["ok"], nextCursor: null } });
  for (const [code, status] of [["INVALID_REQUEST",400], ["UNAUTHORIZED",401], ["FORBIDDEN",403], ["NOT_FOUND",404], ["CONFLICT",409], ["RATE_LIMITED",429], ["INTERNAL_ERROR",500], ["SERVICE_UNAVAILABLE",503]] as const) {
    const response = await fetch(`${origin}/error/${code}`); const body = await response.json() as ApiError;
    assert.equal(response.status, status); assert.equal(body.error.code, code); assert.ok(body.error.message);
  }
  const invalid = await fetch(`${origin}/validate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "x" }) });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: { code: "VALIDATION_ERROR", message: "Validation failed", details: [{ path: ["name"], message: "Invalid value" }] } });
  const malformed = await fetch(`${origin}/validate`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(malformed.status, 400); assert.equal(((await malformed.json()) as ApiError).error.code, "INVALID_REQUEST");
  const large = await fetch(`${origin}/validate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "x".repeat(110_000) }) });
  assert.equal(large.status, 413); assert.equal(((await large.json()) as ApiError).error.code, "PAYLOAD_TOO_LARGE");
  const unexpected = await fetch(`${origin}/unexpected`); assert.equal(unexpected.status, 500);
  assert.deepEqual(await unexpected.json(), { error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
  const missing = await fetch(`${origin}/missing`); assert.equal(missing.status, 404); assert.equal(((await missing.json()) as ApiError).error.code, "NOT_FOUND");
});
