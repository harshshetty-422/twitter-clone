import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import type { createMediaDatabase } from "../src/lib/media-database.js";
import { createMediaRouter } from "../src/routes/media.js";

test("draft post upload permits only its lease holder to call Cloudinary", async (t) => {
  const id = "11111111-1111-4111-8111-111111111111"; let owns = true; let calls = 0;
  const auth: RequestHandler = (req, res, next) => { if (req.get("authorization") !== "Bearer test") { res.status(401).end(); return; } req.auth = { userId: id, emailVerified: true, supabase: {} as SupabaseClient }; next(); };
  const db = { createPostImageIntent: async () => ({ asset_id: id, state: "uploading", owns_upload: owns, lease_ms: 100000 }), complete: async () => true } as unknown as ReturnType<typeof createMediaDatabase>;
  const dependencies = { database: () => db, publicId: () => "internal", upload: async () => { calls++; return { publicId: "internal", assetId: "asset", secureUrl: "https://example.test/image", checksum: "hash", format: "png", width: 1, height: 1, bytes: 1 }; } };
  const app = express(); app.use("/api/media", createMediaRouter(auth, (_req, _res, next) => next(), dependencies));
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => { server.closeAllConnections(); server.close(); });
  const addr = server.address(); assert.ok(addr && typeof addr !== "string");
  const image = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const send = (authenticated = true) => { const body = new FormData(); body.append("file", new Blob([new Uint8Array(image)]), "image.png"); return fetch(`http://127.0.0.1:${addr.port}/api/media/post-images`, { method: "POST", headers: { ...(authenticated ? { authorization: "Bearer test" } : {}), "idempotency-key": id }, body }); };
  assert.equal((await send(false)).status, 401); owns = false; assert.equal((await send()).status, 503); assert.equal(calls, 0);
  owns = true; const response = await send(); assert.equal(response.status, 201); assert.deepEqual(await response.json(), { data: { id } }); assert.equal(calls, 1);
});
