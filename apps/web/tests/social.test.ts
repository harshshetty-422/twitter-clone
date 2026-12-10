import assert from "node:assert/strict";
import test from "node:test";
import { isSocialPage } from "../lib/social";

test("social pages validate public fields and viewer relationships", () => {
  const item = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", avatarUrl: null, isFollowing: true, followsYou: false };
  assert.equal(isSocialPage({ items: [item], nextCursor: null }), true);
  assert.equal(isSocialPage({ items: [{ ...item, isFollowing: "yes" }], nextCursor: null }), false);
  assert.equal(isSocialPage({ items: [{ ...item, avatarUrl: "javascript:alert(1)" }], nextCursor: null }), false);
  assert.equal(isSocialPage({ items: [{ ...item, privateField: "x" }], nextCursor: null }), false);
  assert.equal(isSocialPage({ items: Array(21).fill(item), nextCursor: null }), false);
});
