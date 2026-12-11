import assert from "node:assert/strict";
import test from "node:test";
import { createMediaDatabase } from "../src/lib/media-database.js";
import { processMediaCleanup } from "../src/lib/media-cleanup.js";

test("cleanup claims one job, retries failures and passes only sanitized outcome", async () => {
  const id = "11111111-1111-4111-8111-111111111111"; let claims = 0; let finished: unknown[] = [];
  const db = createMediaDatabase({ query: async (sql, values) => {
    if (sql.includes("recover")) return { rows: [{ recovered: 0 }] };
    if (sql.includes("claim")) return { rows: claims++ ? [] : [{ asset_id: id, public_id: "safe-id", uncertain: false }] };
    finished = values; return { rows: [{ finished: true }] };
  } });
  const result = await processMediaCleanup(db, async () => { throw new Error("private provider error"); });
  assert.deepEqual(result, { attempted: 1, failed: 1 }); assert.equal(finished[2], false); assert.equal(finished[3], "provider");
});

test("cleanup recovers first and processes at most twenty claimed jobs", async () => {
  let recovered = false; let claims = 0; let finished = 0;
  const id = "11111111-1111-4111-8111-111111111111";
  const db = createMediaDatabase({ query: async (sql) => {
    if (sql.includes("recover")) { recovered = true; return { rows: [{ recovered: 40 }] }; }
    if (sql.includes("claim")) { assert.equal(recovered, true); claims++; return { rows: [{ asset_id: id, public_id: "safe-id", uncertain: true }] }; }
    finished++; return { rows: [{ finished: true }] };
  } });
  assert.deepEqual(await processMediaCleanup(db, async () => {}), { attempted: 20, failed: 0 });
  assert.equal(claims, 20); assert.equal(finished, 20);
});
