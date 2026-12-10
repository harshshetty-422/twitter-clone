import assert from "node:assert/strict";
import test from "node:test";
import { fetchProfile, isProfileResponse } from "../lib/profile";
import { queryKeys } from "../lib/query-keys";
import { createApiClient, ApiClientError } from "../lib/api-client";
import type { createClient } from "../lib/supabase/client";

test("profile response validation rejects malformed fields and counts", () => {
  const valid = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 2, isFollowing: false };
  assert.equal(isProfileResponse(valid), true);
  for (const patch of [{ id: "bad" }, { username: "Alex" }, { displayName: "  " }, { bio: 1 }, { bio: "x".repeat(161) }, { avatarUrl: "javascript:alert(1)" }, { followerCount: -1 }, { followingCount: 1.5 }, { followerCount: "2" }, { followingCount: Number.MAX_SAFE_INTEGER + 1 }]) assert.equal(isProfileResponse({ ...valid, ...patch }), false);
  assert.notDeepEqual(queryKeys.profile("user-a", "alex"), queryKeys.profile("user-b", "alex"));
  assert.notDeepEqual(queryKeys.profile("user-a", "alex"), queryKeys.profile("user-a", "sam"));
});

test("profile API query uses the session client and cancellation signal", async () => {
  const oldUrl = process.env.NEXT_PUBLIC_API_URL; const oldFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test";
  const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
  const session = { auth: { getSession: async () => ({ data: { session: { user: { id: "viewer" }, access_token: "fake.token.value" } }, error: null }) } } as unknown as ReturnType<typeof createClient>;
  const signal = new AbortController().signal;
  try {
    globalThis.fetch = async (url, init) => { assert.equal(String(url), "https://api.example.test/api/profiles/alex"); assert.equal(init?.signal, signal); assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake.token.value"); return Response.json({ data: profile }); };
    const client = createApiClient("viewer", session); assert.deepEqual(await fetchProfile(client, "alex", signal), profile);
    globalThis.fetch = async () => Response.json({ data: { ...profile, followerCount: -1 } });
    await assert.rejects(client.request("/api/profiles/alex", isProfileResponse), (error: unknown) => error instanceof ApiClientError && error.code === "INVALID_RESPONSE");
  } finally { globalThis.fetch = oldFetch; if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = oldUrl; }
});
