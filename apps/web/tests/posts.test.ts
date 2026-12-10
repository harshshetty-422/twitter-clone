import assert from "node:assert/strict";
import test from "node:test";
import { isDefinitePostRejection, isFeedPage, isPost, isPostPage, validPostContent } from "../lib/posts";
import { ApiClientError } from "../lib/api-client";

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
  const post = { id: "11111111-1111-4111-8111-111111111111", content: "hello", createdAt: "2026-01-01T12:00:00Z", likeCount: 0, isLiked: false, author: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex", avatarUrl: null } };
  assert.equal(isPost(post), true);
  assert.equal(isPost({ ...post, idempotencyKey: "private" }), false);
  assert.equal(isPost({ ...post, createdAt: "bad" }), false);
  assert.equal(isPostPage({ items: [post], nextCursor: null }), true);
  assert.equal(isPostPage({ items: [post], nextCursor: 42 }), false);
  assert.equal(isFeedPage({ items: [post], nextCursor: "opaque+/=" }), true);
  assert.equal(isFeedPage({ items: Array(21).fill(post), nextCursor: null }), false);
  assert.equal(isFeedPage({ items: [{ ...post, author: {} }], nextCursor: null }), false);
});
