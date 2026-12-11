import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request as httpRequest } from "node:http";
import test from "node:test";
import express from "express";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareMediaUpload } from "../src/middleware/media-upload.js";
import { validateMediaImage } from "../src/lib/media-image.js";
import { createMediaPublicId, uploadMediaImage } from "../src/lib/cloudinary.js";

function deferred() { let resolve!: () => void; const promise = new Promise<void>((done) => { resolve = done; }); return { promise, resolve }; }

async function harness(t: test.TestContext, timeoutMs = 5000) {
  const app = express(); const entered = deferred(); const arrivals: Array<(acquired: boolean) => void> = [];
  app.use((req, _res, next) => { req.auth = { userId: "hardening", emailVerified: true, supabase: {} as SupabaseClient }; next(); });
  const middleware = prepareMediaUpload("post", { timeoutMs, rateMax: 1000 });
  app.post("/", (req, res, next) => { middleware(req, res, next); entered.resolve(); arrivals.shift()?.(Boolean(req.mediaOperation)); }, (_req, res) => res.sendStatus(204));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  const partial = () => { const req = httpRequest(url, { method: "POST", headers: { "content-type": "multipart/form-data; boundary=abc", "transfer-encoding": "chunked" } }); req.on("error", () => {}); req.write('--abc\r\nContent-Disposition: form-data; name="file"; filename="x.png"\r\nContent-Type: image/png\r\n\r\n'); return req; };
  return { url, entered, partial, arrivals };
}

test("cancellation during multipart parsing releases its permit exactly once", async (t) => {
  const h = await harness(t); const req = h.partial(); await h.entered.promise;
  const closed = new Promise<void>((resolve) => req.once("close", resolve)); req.destroy(); await closed;
  const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const form = () => { const data = new FormData(); data.append("file", new Blob([new Uint8Array(png)]), "x.png"); return data; };
  const firstArrival = new Promise<boolean>((resolve) => h.arrivals.push(resolve));
  const secondArrival = new Promise<boolean>((resolve) => h.arrivals.push(resolve));
  const one = h.partial(); const two = h.partial(); assert.deepEqual(await Promise.all([firstArrival, secondArrival]), [true, true]);
  // A third request is rejected if abort/close did not double-release the counter.
  const result = await fetch(h.url, { method: "POST", body: form() }); assert.equal(result.status, 429);
  one.destroy(); two.destroy();
});

test("stalled multipart upload reaches its deadline and closes", async (t) => {
  const h = await harness(t, 100); const req = h.partial(); await h.entered.promise;
  const [response] = await once(req, "response"); assert.equal(response.statusCode, 400); response.resume();
  await once(response, "end");
});

test("cancellation during validation holds the permit until decoding settles", async (t) => {
  const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const entered = deferred(); const finish = deferred(); const original = sharp.prototype.metadata;
  sharp.prototype.metadata = async function (...args: Parameters<typeof original>) { entered.resolve(); await finish.promise; return original.apply(this, args); };
  t.after(() => { sharp.prototype.metadata = original; finish.resolve(); });
  const h = await harness(t); const controller = new AbortController();
  const data = new FormData(); data.append("file", new Blob([new Uint8Array(png)]), "x.png");
  const pending = fetch(h.url, { method: "POST", body: data, signal: controller.signal });
  await entered.promise; controller.abort(); await assert.rejects(pending);
  const other = h.partial();
  const body = new FormData(); body.append("file", new Blob([new Uint8Array(png)]), "x.png");
  assert.equal((await fetch(h.url, { method: "POST", body })).status, 429);
  other.destroy(); finish.resolve();
});

test("provider upload consumes the validated image without another decode", async (t) => {
  const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const image = await validateMediaImage(png, "post");
  const names = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "CLOUDINARY_ENVIRONMENT"] as const;
  const prior = names.map((name) => process.env[name]);
  names.forEach((name, i) => { process.env[name] = ["test-cloud", "test-key", "test-secret", "development"][i]!; });
  t.after(() => names.forEach((name, i) => { if (prior[i] === undefined) delete process.env[name]; else process.env[name] = prior[i]; }));
  const originalMetadata = sharp.prototype.metadata; let calls = 0;
  sharp.prototype.metadata = function (...args: Parameters<typeof originalMetadata>) { calls++; return originalMetadata.apply(this, args); };
  t.after(() => { sharp.prototype.metadata = originalMetadata; });
  const originalUpload = cloudinary.uploader.upload;
  cloudinary.uploader.upload = (async (_data: unknown, options: { public_id: string; timeout: number }) => ({ public_id: options.public_id, asset_id: "asset", secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1/${options.public_id}.png`, version: 1, resource_type: "image", format: "png", width: 1, height: 1, bytes: 1 })) as typeof originalUpload;
  t.after(() => { cloudinary.uploader.upload = originalUpload; });
  const id = createMediaPublicId("post", "11111111-1111-4111-8111-111111111111");
  const result = await uploadMediaImage(image, id);
  assert.equal(result.checksum, image.checksum); assert.equal(calls, 0);
});
