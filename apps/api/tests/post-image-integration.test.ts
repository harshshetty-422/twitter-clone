import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createAuthMiddleware } from "../src/middleware/auth.js";
import { createRequestSupabaseClient } from "../src/lib/supabase.js";
import { createPostsRouter } from "../src/routes/posts.js";
import { createMediaRouter } from "../src/routes/media.js";
import { requireOnboarding } from "../src/middleware/onboarding.js";
import type { createMediaDatabase } from "../src/lib/media-database.js";
import sharp from "sharp";
import { handleApiError } from "../src/middleware/errors.js";

test("image post creation uses caller RPC and returns image metadata", async (t) => {
  const user = "11111111-1111-4111-8111-111111111111", post = "22222222-2222-4222-8222-222222222222", key = "33333333-3333-4333-8333-333333333333", asset = "44444444-4444-4444-8444-444444444444";
  let content = ""; let alt: string | null = null; let stored = false; let calls = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.pathname.endsWith("/user")) return Response.json({ id: user, email: "test@example.invalid", email_confirmed_at: "date", is_anonymous: false });
    if (url.pathname.endsWith("/profiles")) return Response.json([{ id: user, username: "alice", display_name: "Alice", avatar_url: null }]);
    if (url.pathname.endsWith("/rpc/create_media_post")) {
      calls++; const body = JSON.parse(String(init?.body)); if (body.p_asset !== asset) return Response.json({ code: "42501" }, { status: 403 });
      if (body.p_key !== key) { content = body.p_content; alt = body.p_alt; return Response.json(post); }
      if (stored && (content !== body.p_content || alt !== body.p_alt)) return Response.json({ code: "23505" }, { status: 409 });
      stored = true; content = body.p_content; alt = body.p_alt; return Response.json(post);
    }
    if (url.pathname.endsWith("/rpc/post_like_summaries")) return Response.json([{ post_id: post, like_count: 0, is_liked: false }]);
    if (url.pathname.endsWith("/rpc/post_reply_counts")) return Response.json([{ post_id: post, reply_count: 0 }]);
    if (url.pathname.endsWith("/posts")) return Response.json([{ id: post, user_id: user, content, created_at: "2026-01-01T00:00:00Z", image_url: "https://res.cloudinary.com/example/image.png", image_alt_text: alt }]);
    throw new Error("Unexpected request");
  };
  const config = { url: "https://example.test", publishableKey: "sb_publishable_test" };
  const auth = createAuthMiddleware({ getConfig: () => config, createClient: (settings, token) => createRequestSupabaseClient(settings, token, fetcher) });
  let uploads = 0;
  const db = { createPostImageIntent: async () => ({ asset_id: asset, state: uploads ? "ready" : "uploading", owns_upload: !uploads, lease_ms: 100000 }), complete: async () => true } as unknown as ReturnType<typeof createMediaDatabase>;
  const deps = { database: () => db, publicId: () => "internal", upload: async () => { uploads++; return { publicId: "internal", assetId: "asset", secureUrl: "https://res.cloudinary.com/example/image.png", checksum: "hash", format: "png", width: 1, height: 1, bytes: 1 }; } };
  const app = express(); app.use(express.json()); app.use("/api/media", createMediaRouter(auth, requireOnboarding, deps)); app.use("/api/posts", createPostsRouter(auth)); app.use(handleApiError);
  const server = createServer(app).listen(0, "127.0.0.1"); await once(server, "listening"); t.after(() => { server.closeAllConnections(); server.close(); });
  const addr = server.address(); assert.ok(addr && typeof addr !== "string");
  const image = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const upload = () => { const form = new FormData(); form.append("file", new Blob([new Uint8Array(image)]), "photo.png"); return fetch(`http://127.0.0.1:${addr.port}/api/media/post-images`, { method: "POST", headers: { authorization: "Bearer valid.valid.valid", "idempotency-key": key }, body: form }); };
  const firstUpload = await upload(); assert.equal(firstUpload.status, 201); assert.equal((await firstUpload.json()).data.id, asset);
  assert.equal((await upload()).status, 201); assert.equal(uploads, 1);
  const send = (body: unknown, requestKey = key) => fetch(`http://127.0.0.1:${addr.port}/api/posts`, { method: "POST", headers: { authorization: "Bearer valid.valid.valid", "content-type": "application/json", "idempotency-key": requestKey }, body: JSON.stringify(body) });
  const body = { content: "", mediaId: asset, imageAltText: "A photo" };
  const created = await send(body); assert.equal(created.status, 201); assert.deepEqual((await created.json()).data.image, { url: "https://res.cloudinary.com/example/image.png", altText: "A photo" });
  const detail = await fetch(`http://127.0.0.1:${addr.port}/api/posts/${post}`, { headers: { authorization: "Bearer valid.valid.valid" } });
  assert.equal(detail.status, 200); assert.deepEqual((await detail.json()).data.image, { url: "https://res.cloudinary.com/example/image.png", altText: "A photo" });
  assert.equal((await send(body)).status, 201); assert.equal((await send({ ...body, content: "different" })).status, 409);
  assert.equal((await send({ content: "", mediaId: "55555555-5555-4555-8555-555555555555" })).status, 403);
  assert.equal((await send({ content: "", imageUrl: "https://attacker.test/a" })).status, 400); assert.equal(calls, 4);
  const combined = await send({ ...body, content: "Caption" }, "66666666-6666-4666-8666-666666666666"); assert.equal(combined.status, 201); assert.equal((await combined.json()).data.content, "Caption");
});
