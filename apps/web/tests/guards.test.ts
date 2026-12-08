import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getProtectedPageAccess } from "../lib/auth/guards";

test("protected page guard redirects unauthorized and incomplete users and fails closed", async () => {
  let user: unknown = null;
  let authError: unknown = null;
  let profile: unknown = null;
  let profileError: unknown = null;
  let lookup = "";
  const client = { auth: { getUser: async () => ({ data: { user }, error: authError }) }, from: () => ({ select: () => ({ eq: (_field: string, id: string) => { lookup = id; return { maybeSingle: async () => ({ data: profile, error: profileError }) }; } }) }) } as unknown as SupabaseClient;
  const guard = () => getProtectedPageAccess(async () => client);
  assert.equal(await guard(), "login");
  user = { id: "verified-user", email: "test@example.test", email_confirmed_at: "date", is_anonymous: false };
  assert.equal(await guard(), "onboarding");
  assert.equal(lookup, "verified-user");
  profile = { id: "verified-user" }; assert.equal(await guard(), "authorized");
  profileError = { message: "database unavailable" }; assert.equal(await guard(), "unavailable");
  profileError = null; authError = { status: 503 }; assert.equal(await guard(), "unavailable");
  authError = { status: 401 }; assert.equal(await guard(), "login");
  authError = null; user = { id: "unverified", email: "x", email_confirmed_at: null }; assert.equal(await guard(), "login");
  assert.equal(await getProtectedPageAccess(async () => { throw new Error("configuration unavailable"); }), "unavailable");
});
