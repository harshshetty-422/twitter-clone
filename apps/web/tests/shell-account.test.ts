import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getShellAccount } from "../lib/auth/shell-account";

test("shell profile derives identity from verified user and isolates concurrent callers", async () => {
  const observed: string[] = [];
  const client = (id: string, account: { display_name: string; username: string; avatar_url: string | null } | null, authError = false) => ({
    auth: { getUser: async () => ({ data: { user: authError ? null : { id, email_confirmed_at: "date", is_anonymous: false } }, error: authError ? {} : null }) },
    from: () => ({ select: () => ({ eq: (_column: string, value: string) => { observed.push(value); return { maybeSingle: async () => ({ data: account, error: null }) }; } }) }),
  }) as unknown as SupabaseClient;
  const a = client("a", { display_name: "Alex Rivera", username: "alex", avatar_url: null });
  const b = client("b", { display_name: "Sam Taylor", username: "sam", avatar_url: "https://example.test/avatar" });
  assert.deepEqual(await Promise.all([getShellAccount(a), getShellAccount(b)]), [
    { id: "a", displayName: "Alex Rivera", username: "alex", avatarUrl: null },
    { id: "b", displayName: "Sam Taylor", username: "sam", avatarUrl: "https://example.test/avatar" },
  ]);
  assert.deepEqual(observed, ["a", "b"]);
  assert.equal(await getShellAccount(client("a", null)), null);
  assert.equal(await getShellAccount(client("a", null, true)), null);
});
