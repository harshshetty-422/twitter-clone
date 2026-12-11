import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { prepareMediaUpload } from "../src/middleware/media-upload.js";

test("multipart preparation enforces authentication, limits, and shared permits", async (t) => {
  const app = express();
  app.use((req, _res, next) => {
    if (req.get("authorization") === "Bearer test") req.auth = { userId: "user", emailVerified: true, supabase: {} as SupabaseClient };
    next();
  });
  const held: Array<() => void> = [];
  app.post("/:purpose", (req, res, next) => prepareMediaUpload(req.params.purpose === "avatar" ? "avatar" : "post", { rateMax: 100 })(req, res, next), (req, res) => {
    if (req.query.hold) { held.push(() => res.json({ ok: true })); return; }
    res.json({ format: req.mediaUpload?.format });
  });
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
  const form = (bytes: Buffer = png, count = 1) => { const data = new FormData(); for (let i = 0; i < count; i++) data.append("file", new Blob([new Uint8Array(bytes)]), "test.png"); return data; };
  const send = (path: string, body: FormData, auth = true) => fetch(`${url}${path}`, { method: "POST", headers: auth ? { authorization: "Bearer test" } : {}, body });
  assert.equal((await send("/avatar", form(), false)).status, 401);
  const success = await send("/avatar", form()); assert.equal(success.status, 200); assert.deepEqual(await success.json(), { format: "png" });
  assert.equal((await send("/avatar", form(Buffer.alloc(2_097_153)))).status, 413);
  assert.equal((await send("/post", form(Buffer.alloc(5_242_881)))).status, 413);
  assert.equal((await send("/post", form(png, 2))).status, 400);
  const withField = form(); withField.append("extra", "value");
  assert.equal((await send("/post", withField)).status, 400);
  assert.equal((await fetch(`${url}/post`, { method: "POST", headers: { authorization: "Bearer test", "content-type": "multipart/form-data; boundary=x" }, body: "--x\r\ninvalid" })).status, 400);
  assert.equal((await send("/post", form(Buffer.from("invalid")))).status, 400);
  const first = send("/avatar?hold=1", form());
  const second = send("/post?hold=1", form());
  const deadline = Date.now() + 5000;
  while (held.length < 2 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(held.length, 2);
  assert.equal((await send("/post", form())).status, 429);
  held.forEach((finish) => finish());
  assert.equal((await first).status, 200); assert.equal((await second).status, 200);
  assert.equal((await send("/post", form())).status, 200);
  const controller = new AbortController();
  const cancelled = fetch(`${url}/post?hold=1`, { method: "POST", headers: { authorization: "Bearer test" }, body: form(), signal: controller.signal });
  const cancelDeadline = Date.now() + 5000;
  while (held.length < 3 && Date.now() < cancelDeadline) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(held.length, 3); controller.abort();
  await assert.rejects(cancelled);
  // Wait for the server to observe the socket close before asserting recovery.
  await new Promise((resolve) => setTimeout(resolve, 50));
  const afterCancelA = send("/avatar?hold=1", form());
  const afterCancelB = send("/post?hold=1", form());
  const recoveryDeadline = Date.now() + 5000;
  while (held.length < 5 && Date.now() < recoveryDeadline) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(held.length, 5);
  held[3]!(); held[4]!();
  assert.equal((await afterCancelA).status, 200); assert.equal((await afterCancelB).status, 200);
});

test("unverified email is rejected before parsing", async (t) => {
  const app = express();
  app.use((req, _res, next) => { req.auth = { userId: "unverified", emailVerified: false, supabase: {} as SupabaseClient }; next(); });
  app.post("/", prepareMediaUpload("post"), (_req, res) => res.sendStatus(200));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => server.close());
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const body = new FormData(); body.append("file", new Blob(["image"]), "image.png");
  assert.equal((await fetch(`http://127.0.0.1:${address.port}`, { method: "POST", body })).status, 403);
});

test("rate limit expires and malformed input releases permits", async (t) => {
  const app = express();
  app.use((req, _res, next) => { req.auth = { userId: "rate-test", emailVerified: true, supabase: {} as SupabaseClient }; next(); });
  app.post("/", prepareMediaUpload("post", { rateMax: 1, rateWindowMs: 100 }), (_req, res) => res.sendStatus(200));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => server.close());
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const send = () => { const body = new FormData(); body.append("wrong", new Blob(["x"]), "x"); return fetch(`http://127.0.0.1:${address.port}`, { method: "POST", body }); };
  assert.equal((await send()).status, 400);
  assert.equal((await send()).status, 429);
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal((await send()).status, 400);
});

test("missing file is rejected", async (t) => {
  const app = express();
  app.use((req, _res, next) => { req.auth = { userId: "missing-file", emailVerified: true, supabase: {} as SupabaseClient }; next(); });
  app.post("/", prepareMediaUpload("post"), (_req, res) => res.sendStatus(200));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => server.close());
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const response = await fetch(`http://127.0.0.1:${address.port}`, { method: "POST", body: new FormData() });
  assert.equal(response.status, 400);
});

test("validated image cannot be forged for provider upload", async () => {
  const { validatedImageBytes } = await import("../src/lib/media-image.js");
  assert.throws(() => validatedImageBytes({} as Parameters<typeof validatedImageBytes>[0]));
});

test("downstream work retains permit after disconnect until it settles", async (t) => {
  const app = express();
  app.use((req, _res, next) => { req.auth = { userId: "work-test", emailVerified: true, supabase: {} as SupabaseClient }; next(); });
  let started = 0; let resolveStarted!: () => void;
  const bothStarted = new Promise<void>((resolve) => { resolveStarted = resolve; });
  const releases: Array<() => void> = [];
  app.post("/", prepareMediaUpload("post", { rateMax: 100 }), (req, res) => {
    void req.mediaOperation!.run(async () => {
      await new Promise<void>((resolve) => { releases.push(resolve); if (++started === 2) resolveStarted(); });
    }).then(() => { if (!res.destroyed) res.sendStatus(200); });
  });
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const send = (signal?: AbortSignal) => { const body = new FormData(); body.append("file", new Blob([new Uint8Array(png)]), "x.png"); return fetch(`http://127.0.0.1:${address.port}`, { method: "POST", body, signal }); };
  const controller = new AbortController();
  const first = send(controller.signal); const second = send();
  await bothStarted; controller.abort(); await assert.rejects(first);
  assert.equal((await send()).status, 429);
  releases.forEach((resolve) => resolve());
  assert.equal((await second).status, 200);
});
