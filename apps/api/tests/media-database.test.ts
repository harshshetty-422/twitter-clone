import assert from "node:assert/strict";
import test from "node:test";
import { createMediaDatabase } from "../src/lib/media-database.js";

test("media database uses parameterized restricted functions and validates results", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const calls: Array<{ sql: string; values: unknown[] }> = [];
  const db = createMediaDatabase({ query: async (sql, values) => {
    calls.push({ sql, values });
    if (sql.includes("media_intent")) return { rows: [{ asset_id: id, state: "uploading" }] };
    if (sql.includes("media_complete")) return { rows: [{ completed: true }] };
    return { rows: [{ recovered: 1 }] };
  } });
  assert.equal((await db.createIntent({ ownerId: id, purpose: "post", key: id, checksum: "a".repeat(64), publicId: "safe", token: id })).state, "uploading");
  assert.equal(await db.complete(id, id, "https://example.test/image", 2, 2), true);
  assert.equal(await db.recover(), 1);
  assert.equal(calls[0]!.sql.includes(id), false); assert.equal(calls[0]!.values[0], id);
  await assert.rejects(db.createIntent({ ownerId: "invalid", purpose: "post", key: id, checksum: "a".repeat(64), publicId: "safe", token: id }));
  assert.equal(calls.length, 3);
});

test("avatar intent reports lease ownership without trusting malformed results", async () => {
  const id = "11111111-1111-4111-8111-111111111111"; let owner = true;
  const db = createMediaDatabase({ query: async () => ({ rows: [{ asset_id: id, state: "uploading", owns_upload: owner, lease_ms: 60000, operation_complete: false }] }) });
  const request = { ownerId: id, purpose: "avatar" as const, key: id, checksum: "a".repeat(64), publicId: "safe", token: id };
  assert.equal((await db.createAvatarIntent(request)).owns_upload, true);
  owner = false; assert.equal((await db.createAvatarIntent(request)).owns_upload, false);
  await assert.rejects(db.createAvatarIntent({ ...request, purpose: "post" }));
});

test("post image intent validates the owner lease response", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const db = createMediaDatabase({ query: async () => ({ rows: [{ asset_id: id, state: "uploading", owns_upload: false, lease_ms: 1000 }] }) });
  const input = { ownerId: id, purpose: "post" as const, key: id, checksum: "a".repeat(64), publicId: "safe", token: id };
  assert.equal((await db.createPostImageIntent(input)).owns_upload, false);
  await assert.rejects(db.createPostImageIntent({ ...input, purpose: "avatar" }));
});
