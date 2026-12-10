import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ fetch: vi.fn(), profileFetch: vi.fn(), userId: "11111111-1111-4111-8111-111111111111", active: true, observer: null as IntersectionObserverCallback | null }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => ({ userId: mock.userId, isActive: () => mock.active, api: {} }) }));
vi.mock("@/lib/posts", async (original) => ({ ...(await original<typeof import("../lib/posts")>()), fetchFeed: mock.fetch, fetchPosts: mock.profileFetch }));
vi.mock("@/components/posts/post-card", () => ({ PostCard: ({ post }: { post: { content: string; likeCount?: number; isLiked?: boolean } }) => <article>{post.content}{post.likeCount !== undefined && <span>{` ${post.likeCount} ${post.isLiked ? "liked" : "unliked"}`}</span>}</article> }));
import { HomeFeed } from "../components/posts/home-feed";
import { ProfilePosts } from "../components/posts/profile-posts";
import { likeMutationKey } from "../lib/like-cache";

const post = (id: string) => ({ id, content: id, createdAt: "2026-01-01T00:00:00Z", author: { id: mock.userId, username: "alice", displayName: "Alice", avatarUrl: null } });
class Observer {
  constructor(callback: IntersectionObserverCallback) { mock.observer = callback; }
  observe() {} disconnect() {} unobserve() {} takeRecords() { return []; }
}
afterEach(() => { focusManager.setFocused(undefined); vi.unstubAllGlobals(); mock.fetch.mockReset(); mock.profileFetch.mockReset(); mock.active = true; mock.userId = "11111111-1111-4111-8111-111111111111"; mock.observer = null; });

test("returning to the tab refetches fresh Home and Profile posts but waits for a pending like", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  let remote = "before";
  mock.fetch.mockImplementation(async () => ({ items: [{ ...post(remote), likeCount: remote === "before" ? 0 : 3, isLiked: remote !== "before" }], nextCursor: null }));
  mock.profileFetch.mockImplementation(async () => ({ items: [{ ...post(remote), likeCount: remote === "before" ? 0 : 3, isLiked: remote !== "before" }], nextCursor: null }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><HomeFeed /><ProfilePosts viewerId={mock.userId} profileId={mock.userId} username="alice" /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelectorAll("article")).toHaveLength(2));
    remote = "changed in another tab";
    await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); });
    await vi.waitFor(() => expect(host.textContent?.match(/changed in another tab/g)).toHaveLength(2));
    expect(host.textContent?.match(/3 liked/g)).toHaveLength(2);
    const calls = [mock.fetch.mock.calls.length, mock.profileFetch.mock.calls.length];
    let resolve!: () => void;
    const mutation = client.getMutationCache().build(client, { mutationKey: likeMutationKey(mock.userId), mutationFn: () => new Promise<void>((done) => { resolve = done; }) });
    const pending = mutation.execute(undefined);
    await vi.waitFor(() => expect(client.isMutating({ mutationKey: likeMutationKey(mock.userId) })).toBe(1));
    await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); });
    expect([mock.fetch.mock.calls.length, mock.profileFetch.mock.calls.length]).toEqual(calls);
    await act(async () => { resolve(); await pending; });
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("pagination retains ordered unique posts, prevents overlap, and retries a failed page", async () => {
  vi.stubGlobal("IntersectionObserver", Observer);
  let release!: (value: unknown) => void;
  mock.fetch.mockResolvedValueOnce({ items: [post("first")], nextCursor: "opaque+/=" }).mockReturnValueOnce(new Promise((resolve) => { release = resolve; })).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ items: [post("third")], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><HomeFeed /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("first"));
    await vi.waitFor(() => expect(mock.observer).not.toBeNull());
    await act(async () => { mock.observer!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver); mock.observer!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver); });
    expect(mock.fetch).toHaveBeenCalledTimes(2); expect(mock.fetch.mock.calls[1]?.[1]).toBe("opaque+/=");
    expect(host.textContent).toContain("Loading more posts");
    await act(async () => { release({ items: [post("first"), post("second")], nextCursor: "next" }); });
    await vi.waitFor(() => expect(host.textContent).toContain("second"));
    expect(Array.from(host.querySelectorAll("article")).map((item) => item.textContent)).toEqual(["first", "second"]);
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Load more")!);
    await vi.waitFor(() => expect(host.textContent).toContain("Could not load your feed"));
    expect(host.textContent).toContain("first"); expect(host.textContent).toContain("second");
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Try again")!);
    await vi.waitFor(() => expect(host.textContent).toContain("third"));
    expect(host.textContent).toContain("caught up");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("initial loading, empty, error and retry states", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  let release!: (value: unknown) => void;
  mock.fetch.mockReturnValueOnce(new Promise((resolve) => { release = resolve; })).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ items: [], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><HomeFeed /></QueryClientProvider>));
    expect(host.querySelector('[aria-label="Loading posts"]')).not.toBeNull();
    await act(async () => { release({ items: [], nextCursor: null }); });
    await vi.waitFor(() => expect(host.textContent).toContain("No posts yet"));
    await act(async () => { client.clear(); });
    await act(async () => root.unmount());
  } finally { client.clear(); host.remove(); }
  const secondHost = document.createElement("div"); document.body.append(secondHost); const secondRoot = createRoot(secondHost); const secondClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => secondRoot.render(<QueryClientProvider client={secondClient}><HomeFeed /></QueryClientProvider>));
    await vi.waitFor(() => expect(secondHost.textContent).toContain("Could not load your feed"));
    await userEvent.click(secondHost.querySelector("button")!);
    await vi.waitFor(() => expect(secondHost.textContent).toContain("No posts yet"));
  } finally { await act(async () => secondRoot.unmount()); secondClient.clear(); secondHost.remove(); }
});

test("changing viewer scopes the feed cache and hides previous account data", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  mock.fetch.mockResolvedValueOnce({ items: [post("account A")], nextCursor: null }).mockResolvedValueOnce({ items: [post("account B")], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><HomeFeed /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("account A"));
    mock.userId = "22222222-2222-4222-8222-222222222222";
    await act(async () => root.render(<QueryClientProvider client={client}><HomeFeed /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("account B"));
    expect(host.textContent).not.toContain("account A");
    expect(client.getQueryData(["user", mock.userId, "feed"])).toBeDefined();
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});
