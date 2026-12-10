import React, { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mocks = vi.hoisted(() => ({ change: vi.fn(), page: vi.fn(), profile: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) } }) }));
vi.mock("@/lib/social", async (original) => ({ ...(await original<typeof import("../lib/social")>()), setFollowing: mocks.change, fetchSocialPage: mocks.page }));
vi.mock("@/lib/profile", async (original) => ({ ...(await original<typeof import("../lib/profile")>()), fetchProfile: mocks.profile }));
import { QueryProvider, usePrivateSession } from "../components/query-provider";
import { FollowButton } from "../components/profile/follow-button";
import { SocialList } from "../components/profile/social-list";
import { queryKeys } from "../lib/query-keys";

const viewer = "11111111-1111-4111-8111-111111111111";
const target = "22222222-2222-4222-8222-222222222222";
const profile = { id: target, username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 1, followingCount: 0, isFollowing: true };
let root: Root; let host: HTMLDivElement; let captured: QueryClient;
function Harness() {
  const cache = useQueryClient(); const session = usePrivateSession();
  useEffect(() => { cache.setQueryData(queryKeys.profile(viewer, "alex"), profile); }, [cache]);
  return <><button onClick={() => session?.deactivate()}>Logout</button><FollowButton viewerId={viewer} targetId={target} username="alex" isFollowing /></>;
}
function button(name: string) { const found = Array.from(document.querySelectorAll("button")).find((item) => item.textContent?.trim() === name || item.getAttribute("aria-label") === name); if (!found) throw new Error(`Missing ${name}`); return found; }
beforeEach(async () => { mocks.change.mockReset(); mocks.profile.mockReset(); mocks.page.mockReset(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => { root.render(<QueryProvider userId={viewer}><Harness /></QueryProvider>); }); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
test("unfollow confirmation supports cancellation and confirmation", async () => {
  await userEvent.click(button("Following @alex"));
  expect(document.querySelector('[role="dialog"]')).toBeTruthy();
  await userEvent.click(button("Cancel")); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(mocks.change).not.toHaveBeenCalled();
  mocks.change.mockResolvedValue({ ...profile, isFollowing: false, followerCount: 0 });
  await userEvent.click(button("Following @alex")); await userEvent.click(button("Unfollow"));
  await vi.waitFor(() => expect(mocks.change).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
});
test("logout suppresses a late follow completion", async () => {
  let resolve!: (value: typeof profile) => void; mocks.change.mockReturnValue(new Promise((done) => { resolve = done; }));
  await userEvent.click(button("Following @alex")); await userEvent.click(button("Unfollow"));
  await vi.waitFor(() => expect(mocks.change).toHaveBeenCalledOnce());
  // A session event can arrive while the modal blocks pointer interaction.
  await act(async () => { button("Logout").click(); });
  await act(async () => { resolve(profile); });
  expect(document.body.textContent).toContain("Your session changed");
});
test("social list shows viewer-relative badges and paginates without duplicates", async () => {
  mocks.profile.mockResolvedValue(profile);
  const item = { id: target, username: "alex", displayName: "Alex", avatarUrl: null, isFollowing: false, followsYou: true };
  mocks.page.mockImplementation(async (_api: unknown, _username: string, _direction: string, cursor: string | null) => cursor ? { items: [item], nextCursor: null } : { items: [item], nextCursor: "next" });
  await act(async () => { root.render(<QueryProvider userId={viewer}><SocialList viewerId={viewer} username="alex" direction="followers" /></QueryProvider>); });
  await vi.waitFor(() => expect(document.body.textContent).toContain("Follows you"));
  await userEvent.click(button("Load more"));
  await vi.waitFor(() => expect(mocks.page).toHaveBeenCalledTimes(2));
  expect(document.querySelectorAll("article")).toHaveLength(1);
});

function CacheHarness({ initial }: { initial: boolean }) {
  const cache = useQueryClient(); const session = usePrivateSession();
  const initialProfile = { ...profile, isFollowing: initial, followerCount: initial ? 1 : 0 };
  const query = useQuery({ queryKey: queryKeys.profile(viewer, "alex"), queryFn: async () => initialProfile, enabled: false, initialData: initialProfile });
  useEffect(() => { captured = cache; cache.setQueryData(queryKeys.profile(viewer, "viewer"), { ...profile, id: viewer, username: "viewer", followerCount: 0, followingCount: initial ? 1 : 0, isFollowing: false }); cache.setQueryData(queryKeys.followers(viewer, target), { pages: [{ items: [{ id: target, username: "alex", displayName: "Alex", avatarUrl: null, isFollowing: initial, followsYou: true }], nextCursor: null }], pageParams: [null] }); cache.setQueryData(queryKeys.feed(viewer), { pages: [{ items: [], nextCursor: null }], pageParams: [null] }); }, [cache, initial]);
  return <><button onClick={() => session?.deactivate()}>Deactivate</button><FollowButton viewerId={viewer} targetId={target} username="alex" isFollowing={query.data.isFollowing} /></>;
}
async function showCacheHarness(initial: boolean) { await act(async () => { root.render(<QueryProvider key={`cache-${initial}`} userId={viewer}><CacheHarness initial={initial} /></QueryProvider>); }); }
async function startChange(initial: boolean) {
  await userEvent.click(button(`${initial ? "Following" : "Follow"} @alex`));
  if (initial) await userEvent.click(button("Unfollow"));
}
test.each([false, true])("optimistic change rolls back and reconciles authoritative outcome, initially following=%s", async (initial) => {
  let reject!: (error: Error) => void; mocks.change.mockReturnValue(new Promise((_resolve, fail) => { reject = fail; }));
  mocks.profile.mockResolvedValue({ ...profile, isFollowing: !initial, followerCount: initial ? 0 : 1 });
  await showCacheHarness(initial); await startChange(initial);
  await vi.waitFor(() => expect(captured.getQueryData<{ isFollowing: boolean }>(queryKeys.profile(viewer, "alex"))?.isFollowing).toBe(!initial));
  expect(captured.getQueryData<{ followingCount: number }>(queryKeys.profile(viewer, "viewer"))?.followingCount).toBe(initial ? 0 : 1);
  await act(async () => { reject(new Error("ambiguous network")); });
  await vi.waitFor(() => expect(mocks.profile).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(captured.getQueryState(queryKeys.feed(viewer))?.isInvalidated).toBe(true));
  await vi.waitFor(() => expect(captured.getQueryData<{ isFollowing: boolean }>(queryKeys.profile(viewer, "alex"))?.isFollowing).toBe(!initial));
  expect(captured.getQueryData<{ followingCount: number }>(queryKeys.profile(viewer, "viewer"))?.followingCount).toBe(initial ? 0 : 1);
  expect(captured.getQueryData<{ pages: { items: { isFollowing: boolean }[] }[] }>(queryKeys.followers(viewer, target))?.pages[0]?.items[0]?.isFollowing).toBe(!initial);
});
test.each([false, true])("confirmed follow change invalidates the viewer feed, initially following=%s", async (initial) => {
  mocks.change.mockResolvedValue({ ...profile, isFollowing: !initial });
  await showCacheHarness(initial); await startChange(initial);
  await vi.waitFor(() => expect(captured.getQueryState(queryKeys.feed(viewer))?.isInvalidated).toBe(true));
  expect(captured.getQueryData(queryKeys.feed(viewer))).toEqual({ pages: [{ items: [], nextCursor: null }], pageParams: [null] });
});
test("failed authoritative refresh rolls back and locks the control", async () => {
  mocks.change.mockRejectedValue(new Error("network")); mocks.profile.mockRejectedValue(new Error("offline"));
  await showCacheHarness(false); await startChange(false);
  await vi.waitFor(() => expect(document.body.textContent).toContain("Refresh this page"));
  expect((button("Follow @alex") as HTMLButtonElement).disabled).toBe(true);
  expect(captured.getQueryData<{ followingCount: number }>(queryKeys.profile(viewer, "viewer"))?.followingCount).toBe(0);
});
test.each([false, true])("failed mutation restores original relationship when authoritative state is unchanged, initially following=%s", async (initial) => {
  mocks.change.mockRejectedValue(new Error("network"));
  mocks.profile.mockResolvedValue({ ...profile, isFollowing: initial, followerCount: initial ? 1 : 0 });
  await showCacheHarness(initial); await startChange(initial);
  await vi.waitFor(() => expect(mocks.profile).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(captured.getQueryData<{ isFollowing: boolean }>(queryKeys.profile(viewer, "alex"))?.isFollowing).toBe(initial));
  expect(captured.getQueryData<{ followingCount: number }>(queryKeys.profile(viewer, "viewer"))?.followingCount).toBe(initial ? 1 : 0);
  expect(captured.getQueryData<{ pages: { items: { isFollowing: boolean }[] }[] }>(queryKeys.followers(viewer, target))?.pages[0]?.items[0]?.isFollowing).toBe(initial);
});
test("late reconciliation cannot update the next account cache", async () => {
  let resolve!: (value: typeof profile) => void;
  mocks.change.mockRejectedValue(new Error("network")); mocks.profile.mockReturnValue(new Promise((done) => { resolve = done; }));
  await showCacheHarness(false); await startChange(false); await vi.waitFor(() => expect(mocks.profile).toHaveBeenCalledOnce());
  await act(async () => { button("Deactivate").click(); });
  const nextViewer = "33333333-3333-4333-8333-333333333333"; let nextCache!: QueryClient;
  function Next() { const client = useQueryClient(); useEffect(() => { nextCache = client; }, [client]); return <p>New account</p>; }
  await act(async () => { root.render(<QueryProvider key="new" userId={nextViewer}><Next /></QueryProvider>); });
  const marker = { ...profile, displayName: "New account data" }; nextCache.setQueryData(queryKeys.profile(nextViewer, "alex"), marker);
  const feedMarker = { pages: [{ items: [], nextCursor: null }], pageParams: [null] }; nextCache.setQueryData(queryKeys.feed(nextViewer), feedMarker);
  await act(async () => { resolve(profile); });
  expect(nextCache.getQueryData(queryKeys.profile(nextViewer, "alex"))).toEqual(marker);
  expect(nextCache.getQueryData(queryKeys.profile(viewer, "alex"))).toBeUndefined();
  expect(nextCache.getQueryData(queryKeys.feed(nextViewer))).toEqual(feedMarker);
  expect(nextCache.getQueryState(queryKeys.feed(nextViewer))?.isInvalidated).toBe(false);
});
