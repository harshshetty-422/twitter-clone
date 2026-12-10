import assert from "node:assert/strict";
import test from "node:test";
import { changedProfileFields, editProfileSchema, profileValues, profileEditErrorState, updateProfile } from "../lib/profile-edit";
import { createQueryClient } from "../lib/query-client";
import { queryKeys } from "../lib/query-keys";
import { applyProfileUpdate } from "../lib/profile-update-cache";
import { createPrivateQuerySession } from "../lib/private-query-session";
import { sessionMutationOptions } from "../lib/session-mutation";
import { MutationObserver } from "@tanstack/react-query";
import { createApiClient, ApiClientError } from "../lib/api-client";
import type { createClient } from "../lib/supabase/client";

test("profile editing validates Unicode and sends only changed fields", () => {
  const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: "Hello", avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
  assert.deepEqual(changedProfileFields(profile, profileValues(profile)), {});
  assert.deepEqual(changedProfileFields(profile, { ...profileValues(profile), displayName: "New" }), { displayName: "New" });
  assert.deepEqual(changedProfileFields(profile, { ...profileValues(profile), username: "new_name", bio: "\u0085\u2003" }), { username: "new_name", bio: null });
  const whitespace = { ...profile, bio: "\u0085\u2003" };
  assert.deepEqual(changedProfileFields(whitespace, profileValues(whitespace)), {});
  assert.deepEqual(changedProfileFields(whitespace, { ...profileValues(whitespace), bio: "" }), { bio: null });
  const noBio = { ...profile, bio: null }; assert.deepEqual(changedProfileFields(noBio, { ...profileValues(noBio), bio: "\u2003" }), {});
  assert.equal(editProfileSchema.safeParse({ username: "alex", displayName: "😀".repeat(50), bio: "😀".repeat(160) }).success, true);
  for (const value of [{ username: "AL", displayName: "Alex", bio: "" }, { username: "alex", displayName: "😀".repeat(51), bio: "" }, { username: "alex", displayName: " ", bio: "" }, { username: "alex", displayName: "Alex", bio: "😀".repeat(161) }]) assert.equal(editProfileSchema.safeParse(value).success, false);
});

test("profile update errors distinguish conflict, authorization and uncertain outcomes", () => {
  assert.equal(profileEditErrorState(new ApiClientError("CONFLICT", 409, "")), "conflict");
  assert.equal(profileEditErrorState(new ApiClientError("UNAUTHORIZED", 401, "")), "auth");
  assert.equal(profileEditErrorState(new ApiClientError("VALIDATION_ERROR", 400, "")), "validation");
  for (const error of [new ApiClientError("SERVICE_UNAVAILABLE", 503, ""), new ApiClientError("NETWORK_ERROR", null, ""), new ApiClientError("INVALID_RESPONSE", 200, "")]) assert.equal(profileEditErrorState(error), "uncertain");
});

test("profile update forwards only patch data and rejects an unexpected owner", async () => {
  const oldUrl = process.env.NEXT_PUBLIC_API_URL; const oldFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test";
  const viewer = "11111111-1111-4111-8111-111111111111";
  const profile = { id: viewer, username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
  const supabase = { auth: { getSession: async () => ({ data: { session: { user: { id: viewer }, access_token: "fake.token.value" } }, error: null }) } } as unknown as ReturnType<typeof createClient>;
  try {
    globalThis.fetch = async (url, init) => { assert.equal(String(url), "https://api.example.test/api/profiles/me"); assert.equal(init?.method, "PATCH"); assert.deepEqual(JSON.parse(String(init?.body)), { displayName: "Alex" }); return Response.json({ data: profile }); };
    const api = createApiClient(viewer, supabase); assert.deepEqual(await updateProfile(api, viewer, { displayName: "Alex" }), profile);
    globalThis.fetch = async () => Response.json({ data: { ...profile, id: "22222222-2222-4222-8222-222222222222" } });
    await assert.rejects(updateProfile(api, viewer, { displayName: "Alex" }), (error: unknown) => error instanceof ApiClientError && error.code === "INVALID_RESPONSE");
  } finally { globalThis.fetch = oldFetch; if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = oldUrl; }
});

test("profile update replaces old key, populates new key and refreshes shell", () => {
  const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
  const cache = createQueryClient(); cache.setQueryData(queryKeys.profile(profile.id, "alex"), profile);
  const calls: string[] = []; const router = { replace: (path: string) => calls.push(path), refresh: () => calls.push("refresh") };
  const updated = { ...profile, username: "new_name" }; applyProfileUpdate(cache, router, profile, updated);
  assert.equal(cache.getQueryData(queryKeys.profile(profile.id, "alex")), undefined);
  assert.deepEqual(cache.getQueryData(queryKeys.profile(profile.id, "new_name")), updated);
  assert.deepEqual(calls, ["/profile/new_name", "refresh"]); cache.clear();
});

test("profile updates reconcile author references across viewer-scoped content without changing other accounts", () => {
  const viewer = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
  const original = { id: viewer, username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
  const updated = { ...original, username: "renamed", displayName: "New Name" };
  const post = { id: "post", content: "hello", createdAt: "2026-01-01T00:00:00Z", likeCount: 1, isLiked: true, replyCount: 1, author: { id: viewer, username: "alex", displayName: "Alex", avatarUrl: null } };
  const cache = createQueryClient(); const page = { pages: [{ items: [post], nextCursor: "cursor" }], pageParams: [null] };
  cache.setQueryData(queryKeys.feed(viewer), page); cache.setQueryData(queryKeys.posts(viewer, viewer), page); cache.setQueryData(queryKeys.post(viewer, post.id), post);
  cache.setQueryData(queryKeys.replies(viewer, post.id), { pages: [{ items: [{ id: "reply", author: post.author }], nextCursor: null }], pageParams: [null] });
  cache.setQueryData(queryKeys.followers(viewer, other), { pages: [{ items: [{ ...post.author, isFollowing: false, followsYou: true }], nextCursor: null }], pageParams: [null] });
  cache.setQueryData(queryKeys.feed(other), page);
  applyProfileUpdate(cache, { replace: () => {}, refresh: () => {} }, original, updated);
  const feed = cache.getQueryData<typeof page>(queryKeys.feed(viewer))!;
  assert.equal(feed.pages[0]!.items[0]!.author.username, "renamed"); assert.equal(feed.pages[0]!.items[0]!.isLiked, true);
  assert.equal(feed.pages[0]!.nextCursor, "cursor"); assert.deepEqual(feed.pageParams, [null]);
  assert.equal(cache.getQueryData<typeof post>(queryKeys.post(viewer, post.id))!.author.displayName, "New Name");
  assert.equal(cache.getQueryData<typeof page>(queryKeys.feed(other))!.pages[0]!.items[0]!.author.username, "alex");
  assert.equal(cache.getQueryData<{ pages: { items: { author: { username: string } }[] }[] }>(queryKeys.replies(viewer, post.id))!.pages[0]!.items[0]!.author.username, "renamed");
  assert.equal(cache.getQueryData<{ pages: { items: { username: string }[] }[] }>(queryKeys.followers(viewer, other))!.pages[0]!.items[0]!.username, "renamed");
  cache.clear();
});

test("profile mutation ignores completion after logout or account switch", async () => {
  for (const nextUser of [null, "user-b"]) {
    const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
    const cache = createQueryClient(); const session = createPrivateQuerySession(profile.id, cache, () => {}); let resolve!: (value: typeof profile) => void;
    const pending = new Promise<typeof profile>((done) => { resolve = done; }); const calls: string[] = [];
    const router = { replace: (path: string) => calls.push(path), refresh: () => calls.push("refresh") };
    const observer = new MutationObserver(cache, sessionMutationOptions<typeof profile, Error, void, unknown>(session, { mutationFn: () => pending }, { onSuccess: (effects, updated) => { effects.commit(() => { applyProfileUpdate(cache, router, profile, updated); return undefined; }); } }));
    const operation = observer.mutate(undefined); await Promise.resolve(); await Promise.resolve(); session.authChanged(nextUser); resolve({ ...profile, username: "new_name" }); await operation.catch(() => {});
    assert.deepEqual(calls, []); assert.equal(cache.getQueryData(queryKeys.profile(profile.id, "new_name")), undefined); cache.clear();
  }
});
