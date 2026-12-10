import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { focusManager, QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ active: true, generation: 0, userId: "11111111-1111-4111-8111-111111111111", fetchPost: vi.fn(), fetchReplies: vi.fn(), create: vi.fn(), remove: vi.fn() }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => { const generation = mock.generation; return { userId: mock.userId, isActive: () => mock.active && mock.generation === generation, api: {} }; } }));
vi.mock("@/components/shell/account-context", () => ({ useShellAccount: () => null }));
vi.mock("@/components/posts/post-card", () => ({ PostCard: () => <div>Original post</div> }));
vi.mock("@/lib/posts", async (original) => ({ ...(await original<typeof import("../lib/posts")>()), fetchPost: mock.fetchPost, fetchReplies: mock.fetchReplies, createReply: mock.create, deleteReply: mock.remove }));
import { PostDetail } from "../components/posts/post-detail";
import { queryKeys } from "../lib/query-keys";

test("reply composer prevents duplicate submissions and reconciles after success", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [], nextCursor: null });
  let resolve!: (value: unknown) => void; mock.create.mockReturnValue(new Promise((done) => { resolve = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector("#reply-content")).not.toBeNull());
    await userEvent.fill(host.querySelector<HTMLTextAreaElement>("#reply-content")!, "hello");
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    expect(mock.create).toHaveBeenCalledTimes(1);
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
    await act(async () => resolve({ id: "33333333-3333-4333-8333-333333333333" }));
    await vi.waitFor(() => expect(host.textContent).toContain("Reply posted."));
    expect(mock.fetchReplies.mock.calls.length).toBeGreaterThan(1);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("deleting an owned reply invalidates home and profile counts and reloads detail", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  const reply = { id: "33333333-3333-4333-8333-333333333333", postId, content: "owned reply", createdAt: "2026-01-01T00:00:00Z", author: { id: viewer, username: "alice", displayName: "Alice", avatarUrl: null } };
  mock.active = true; mock.remove.mockReset(); mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  let count = 1; mock.fetchPost.mockImplementation(async () => ({ id: postId, replyCount: count, author: { id: viewer } }));
  mock.fetchReplies.mockImplementation(async () => ({ items: count ? [reply] : [], nextCursor: null }));
  mock.remove.mockImplementation(async () => { count = 0; });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const pageData = () => ({ pages: [{ items: [{ id: postId, replyCount: count }], nextCursor: null }], pageParams: [null] });
  client.setQueryData(queryKeys.feed(viewer), pageData()); client.setQueryData(queryKeys.posts(viewer, viewer), pageData());
  const feedObserver = new QueryObserver(client, { queryKey: queryKeys.feed(viewer), queryFn: async () => pageData(), staleTime: Infinity });
  const profileObserver = new QueryObserver(client, { queryKey: queryKeys.posts(viewer, viewer), queryFn: async () => pageData(), staleTime: Infinity });
  const unsubscribeFeed = feedObserver.subscribe(() => {}), unsubscribeProfile = profileObserver.subscribe(() => {});
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("owned reply"));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Delete")!);
    await vi.waitFor(() => expect(document.body.textContent).toContain("Delete reply?"));
    await userEvent.click(Array.from(document.querySelectorAll("button")).find((button) => button.textContent === "Delete reply")!);
    await vi.waitFor(() => expect(host.textContent).toContain("No replies yet."));
    expect(mock.remove).toHaveBeenCalledWith(expect.anything(), reply.id);
    await vi.waitFor(() => expect(feedObserver.getCurrentResult().data?.pages[0]?.items[0]?.replyCount).toBe(0));
    await vi.waitFor(() => expect(profileObserver.getCurrentResult().data?.pages[0]?.items[0]?.replyCount).toBe(0));
    await vi.waitFor(() => expect(client.getQueryData<{ replyCount: number }>(queryKeys.post(viewer, postId))?.replyCount).toBe(0));
  } finally { unsubscribeFeed(); unsubscribeProfile(); await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("detail and replies refetch on tab focus even when fresh", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("No replies yet."));
    const posts = mock.fetchPost.mock.calls.length, replies = mock.fetchReplies.mock.calls.length;
    await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); });
    await vi.waitFor(() => { expect(mock.fetchPost.mock.calls.length).toBeGreaterThan(posts); expect(mock.fetchReplies.mock.calls.length).toBeGreaterThan(replies); });
  } finally { focusManager.setFocused(undefined); await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("uncertain reply retains its retry key when reconciliation fails", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.create.mockReset(); mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } });
  mock.fetchReplies.mockResolvedValueOnce({ items: [], nextCursor: null }).mockRejectedValue(new Error("offline"));
  mock.create.mockRejectedValue(new Error("response lost"));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("No replies yet."));
    await userEvent.fill(host.querySelector<HTMLTextAreaElement>("#reply-content")!, "uncertain");
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("result is uncertain"));
    await vi.waitFor(() => expect(host.textContent).toContain("Could not load replies"));
    expect(host.querySelector<HTMLTextAreaElement>("#reply-content")!.disabled).toBe(true);
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(mock.create).toHaveBeenCalledTimes(2));
    expect(mock.create.mock.calls[0]![3]).toBe(mock.create.mock.calls[1]![3]);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("reply composer is keyboard accessible at mobile and desktop sizes in both themes", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector("#reply-content")).not.toBeNull());
    for (const width of [360, 768, 1280]) for (const dark of [false, true]) {
      await page.viewport(width, 800); document.documentElement.classList.toggle("dark", dark);
      const textarea = host.querySelector<HTMLTextAreaElement>("#reply-content")!;
      expect(host.querySelector('label[for="reply-content"]')?.textContent).toBe("Write a reply");
      textarea.focus(); expect(document.activeElement).toBe(textarea);
      await userEvent.keyboard("hello"); expect(textarea.value).toBe("hello");
      expect(textarea.getBoundingClientRect().right).toBeLessThanOrEqual(width + 1);
      await userEvent.clear(textarea);
    }
  } finally { document.documentElement.classList.remove("dark"); await page.viewport(1280, 720); await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("late reply success cannot invalidate a different account after switching", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", next = "55555555-5555-4555-8555-555555555555", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.userId = viewer; mock.create.mockReset(); mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [], nextCursor: null });
  let resolve!: (value: unknown) => void; mock.create.mockReturnValue(new Promise((done) => { resolve = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const nextFeed = { pages: [{ items: [], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(next), nextFeed);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector("#reply-content")).not.toBeNull());
    await userEvent.fill(host.querySelector<HTMLTextAreaElement>("#reply-content")!, "pending");
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    mock.generation++; mock.userId = next;
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail key={next} viewerId={next} postId={postId} /></QueryClientProvider>));
    await act(async () => resolve({ id: "33333333-3333-4333-8333-333333333333" }));
    expect(client.getQueryData(queryKeys.feed(next))).toEqual(nextFeed);
    expect(client.getQueryState(queryKeys.feed(next))?.isInvalidated).toBe(false);
    expect(host.textContent).not.toContain("Reply posted.");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); mock.userId = viewer; mock.generation++; }
});

test("reply pagination keeps loaded rows on failure and removes duplicates", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  const reply = (id: string) => ({ id, postId, content: id, createdAt: "2026-01-01T00:00:00Z", author: { id: viewer, username: "alice", displayName: "Alice", avatarUrl: null } });
  mock.active = true; mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } });
  mock.fetchReplies.mockResolvedValueOnce({ items: [reply("first")], nextCursor: "opaque" }).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ items: [reply("first"), reply("second")], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("first"));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Load more")!);
    await vi.waitFor(() => expect(host.textContent).toContain("Could not load replies")); expect(host.textContent).toContain("first");
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Try again")!);
    await vi.waitFor(() => expect(host.textContent).toContain("second"));
    expect(host.textContent?.match(/first/g)).toHaveLength(1);
    expect(mock.fetchReplies.mock.calls[1]![2]).toBe("opaque"); expect(mock.fetchReplies.mock.calls[2]![2]).toBe("opaque");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("another user's reply has no deletion control", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [{ id: "other", postId, content: "other reply", createdAt: "2026-01-01T00:00:00Z", author: { id: "55555555-5555-4555-8555-555555555555", username: "other", displayName: "Other", avatarUrl: null } }], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("other reply"));
    expect(Array.from(host.querySelectorAll("button")).some((button) => button.textContent === "Delete")).toBe(false);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("a lost response retries the same key and late success cannot update a deactivated session", async () => {
  const viewer = "11111111-1111-4111-8111-111111111111", postId = "22222222-2222-4222-8222-222222222222";
  mock.active = true; mock.create.mockReset(); mock.fetchPost.mockReset(); mock.fetchReplies.mockReset();
  mock.fetchPost.mockResolvedValue({ id: postId, author: { id: viewer } }); mock.fetchReplies.mockResolvedValue({ items: [], nextCursor: null });
  let resolve!: (value: unknown) => void;
  mock.create.mockRejectedValueOnce(new Error("response lost")).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostDetail viewerId={viewer} postId={postId} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector("#reply-content")).not.toBeNull());
    await userEvent.fill(host.querySelector<HTMLTextAreaElement>("#reply-content")!, "retry me");
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("result is uncertain"));
    await userEvent.click(host.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    expect(mock.create).toHaveBeenCalledTimes(2);
    expect(mock.create.mock.calls[0]![3]).toBe(mock.create.mock.calls[1]![3]);
    mock.active = false;
    await act(async () => resolve({ id: "33333333-3333-4333-8333-333333333333" }));
    expect(host.textContent).not.toContain("Reply posted.");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); mock.active = true; }
});
