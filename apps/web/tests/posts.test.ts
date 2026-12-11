import assert from "node:assert/strict";
import test from "node:test";
import { createReply, deleteReply, fetchReplies, isDefinitePostRejection, isFeedPage, isPost, isPostPage, validPostContent } from "../lib/posts";
import { ApiClientError } from "../lib/api-client";
import type { createApiClient } from "../lib/api-client";

test("post validation counts Unicode code points and rejects blank and malformed text", () => {
  assert.equal(validPostContent("😀".repeat(280)), true);
  assert.equal(validPostContent("😀".repeat(281)), false);
  for (const value of ["", " \u00a0\u2003", "\ud800", "hello\0"]) assert.equal(validPostContent(value), false);
});

test("only known pre-insertion errors are definite rejections", () => {
  for (const [code, status] of [["VALIDATION_ERROR", 400], ["AUTH_REQUIRED", 401], ["PAYLOAD_TOO_LARGE", 413], ["INVALID_CONFIGURATION", null]] as const) assert.equal(isDefinitePostRejection(new ApiClientError(code, status, "safe")), true);
  for (const [code, status] of [["UNAUTHORIZED", 401], ["FORBIDDEN", 403], ["CONFLICT", 409], ["SERVICE_UNAVAILABLE", 503], ["INTERNAL_ERROR", 500], ["INVALID_RESPONSE", 400], ["NETWORK_ERROR", null], ["VALIDATION_ERROR", 500]] as const) assert.equal(isDefinitePostRejection(new ApiClientError(code, status, "safe")), false);
  assert.equal(isDefinitePostRejection(new Error("unknown")), false);
});

test("post and page response validation rejects malformed public data", () => {
  const post = { id: "11111111-1111-4111-8111-111111111111", content: "hello", createdAt: "2026-01-01T12:00:00Z", likeCount: 0, isLiked: false, replyCount: 0, author: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex", avatarUrl: null } };
  assert.equal(isPost(post), true);
  assert.equal(isPost({ ...post, content: "", image: { url: "https://example.com/photo.png", altText: null } }), true);
  assert.equal(isFeedPage({ items: [{ ...post, image: { url: "https://example.com/photo.png", altText: "A view" } }], nextCursor: null }), true);
  assert.equal(isPost({ ...post, image: { url: "javascript:alert(1)", altText: null } }), false);
  assert.equal(isPost({ ...post, idempotencyKey: "private" }), false);
  assert.equal(isPost({ ...post, createdAt: "bad" }), false);
  assert.equal(isPost({ ...post, replyCount: -1 }), false);
  assert.equal(isPost({ ...post, replyCount: undefined }), false);
  assert.equal(isPostPage({ items: [post], nextCursor: null }), true);
  assert.equal(isPostPage({ items: [post], nextCursor: 42 }), false);
  assert.equal(isFeedPage({ items: [post], nextCursor: "opaque+/=" }), true);
  assert.equal(isFeedPage({ items: Array(21).fill(post), nextCursor: null }), false);
  assert.equal(isFeedPage({ items: [{ ...post, author: {} }], nextCursor: null }), false);
});

test("reply client validates pages and reuses the submitted idempotency key", async () => {
  const postId = "11111111-1111-4111-8111-111111111111";
  const reply = { id: "33333333-3333-4333-8333-333333333333", postId, content: "hello", createdAt: "2026-01-01T12:00:00Z", author: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex", avatarUrl: null } };
  const calls: { path: string; options: unknown }[] = [];
  let result: unknown = { items: [reply], nextCursor: "opaque" };
  const api = { request: async (path: string, validate: (value: unknown) => boolean, options: unknown) => {
    calls.push({ path, options }); if (!validate(result)) throw new Error("Invalid response"); return result;
  } } as unknown as ReturnType<typeof createApiClient>;
  assert.equal((await fetchReplies(api, postId, "opaque", new AbortController().signal)).items.length, 1);
  assert.match(calls[0]!.path, /cursor=opaque/);
  result = { items: [reply], nextCursor: 1 }; await assert.rejects(fetchReplies(api, postId, null, new AbortController().signal));
  result = reply; await createReply(api, postId, "hello", "key"); await createReply(api, postId, "hello", "key");
  assert.deepEqual(calls[2]!.options, calls[3]!.options);
  result = undefined; await deleteReply(api, reply.id);
  assert.equal(calls[4]!.path, `/api/replies/${reply.id}`);
});
