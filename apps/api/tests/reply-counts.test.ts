import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getReplyCounts } from "../src/lib/reply-counts.js";

const first = "11111111-1111-4111-8111-111111111111";
const second = "22222222-2222-4222-8222-222222222222";

test("reply counts use one caller-scoped RPC and reject incomplete or invalid responses", async () => {
  let calls = 0;
  let data: unknown = [{ post_id: first, reply_count: 7 }, { post_id: second, reply_count: 0 }];
  let error: unknown = null;
  const client = { rpc: async (name: string, args: unknown) => {
    calls++;
    assert.equal(name, "post_reply_counts");
    assert.deepEqual(args, { p_post_ids: [first, second] });
    return { data, error };
  } } as unknown as SupabaseClient;
  assert.deepEqual(await getReplyCounts(client, []), new Map());
  assert.equal(await getReplyCounts(client, [first, first]), null);
  assert.equal(calls, 0);
  assert.deepEqual(await getReplyCounts(client, [first, second]), new Map([[first, 7], [second, 0]]));
  for (const invalid of [[], [{ post_id: first, reply_count: 1 }], [{ post_id: first, reply_count: 1 }, { post_id: first, reply_count: 2 }], [{ post_id: first, reply_count: -1 }, { post_id: second, reply_count: 0 }]]) {
    data = invalid;
    assert.equal(await getReplyCounts(client, [first, second]), null);
  }
  data = [{ post_id: first, reply_count: 7 }, { post_id: second, reply_count: 0 }]; error = { message: "failure" };
  assert.equal(await getReplyCounts(client, [first, second]), null);
});
