import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ create: vi.fn(), upload: vi.fn(), remove: vi.fn(), like: vi.fn(), likeState: vi.fn(), active: true }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => ({ userId: "11111111-1111-4111-8111-111111111111", isActive: () => mock.active, api: {} }) }));
vi.mock("@/lib/posts", async (original) => ({ ...(await original<typeof import("../lib/posts")>()), createPost: mock.create, uploadPostImage: mock.upload, deletePost: mock.remove, setLike: mock.like, fetchLikeState: mock.likeState }));
import { PostComposer, PostComposerProvider } from "../components/posts/post-composer";
import { ComposeTrigger } from "../components/posts/compose-trigger";
import { PostCard } from "../components/posts/post-card";
import { ApiClientError } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";
async function pngFixture() { const canvas = document.createElement("canvas"); canvas.width = 2; canvas.height = 2; const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), "image/png")); return new File([blob], "photo.png", { type: "image/png" }); }
const confirmedPost = { id: "22222222-2222-4222-8222-222222222222", content: "hello", createdAt: "2026-01-01T00:00:00Z", likeCount: 0, isLiked: false, replyCount: 0, author: { id: "11111111-1111-4111-8111-111111111111", username: "alice", displayName: "Alice", avatarUrl: null } };

test("like and unlike share a fixed 22px heart and reject duplicate clicks while pending", async () => {
  mock.active = true; mock.like.mockReset(); let resolve!: (value: { likeCount: number; isLiked: boolean }) => void;
  mock.like.mockReturnValueOnce(new Promise((done) => { resolve = done; })).mockResolvedValueOnce({ likeCount: 0, isLiked: false });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  const initial = { pages: [{ items: [confirmedPost], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(viewer), initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    const heart = host.querySelector('[aria-label="Like post"] svg')!; const geometry = heart.querySelector("path")!.getAttribute("d");
    expect(heart.getAttribute("width")).toBe("22"); expect(heart.getAttribute("height")).toBe("22"); expect(heart.getAttribute("fill")).toBe("none");
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Like post"]')!);
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Unlike post"]')).not.toBeNull());
    await act(async () => { host.querySelector<HTMLButtonElement>('[aria-label="Unlike post"]')!.click(); });
    expect(mock.like).toHaveBeenCalledTimes(1); expect(heart.getAttribute("fill")).toBe("currentColor"); expect(heart.querySelector("path")!.getAttribute("d")).toBe(geometry);
    await act(async () => { resolve({ likeCount: 1, isLiked: true }); });
    await vi.waitFor(() => expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pages[0]?.items[0]?.isLiked).toBe(true));
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={{ ...confirmedPost, likeCount: 1, isLiked: true }} viewerId={viewer} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector<HTMLButtonElement>('[aria-label="Unlike post"]')?.disabled).toBe(false));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Unlike post"]')!);
    await vi.waitFor(() => expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pages[0]?.items[0]?.isLiked).toBe(false));
    expect(mock.like.mock.calls.map((call) => call[2])).toEqual([true, false]);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("confirmed rejection rolls back before authoritative recovery", async () => {
  mock.active = true; mock.like.mockReset(); mock.likeState.mockReset();
  let recover!: (value: { likeCount: number; isLiked: boolean }) => void;
  mock.like.mockRejectedValueOnce(new ApiClientError("FORBIDDEN", 403, "safe"));
  mock.likeState.mockReturnValueOnce(new Promise((done) => { recover = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  const initial = { pages: [{ items: [confirmedPost], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(viewer), initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Like post"]')!);
    await vi.waitFor(() => expect(mock.likeState).toHaveBeenCalledOnce());
    expect(client.getQueryData(queryKeys.feed(viewer))).toEqual(initial);
    await act(async () => { recover({ likeCount: 0, isLiked: false }); });
    await vi.waitFor(() => expect(host.textContent).toContain("Like status refreshed"));
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("likes update feed and profile optimistically and reconcile an ambiguous result", async () => {
  mock.active = true; mock.like.mockReset(); mock.likeState.mockReset();
  let serverCommitted = false;
  let reject!: (error: Error) => void; mock.like.mockReturnValue(new Promise((_resolve, fail) => { reject = fail; }));
  mock.likeState.mockImplementation(async () => { expect(serverCommitted).toBe(true); return { likeCount: 2, isLiked: true }; });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  const initial = { pages: [{ items: [confirmedPost], nextCursor: "opaque" }], pageParams: [null] };
  client.setQueryData(queryKeys.feed(viewer), initial); client.setQueryData([...queryKeys.posts(viewer, viewer), "alice"], initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Like post"]')!);
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Unlike post"]')).not.toBeNull());
    expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pages[0]?.items[0]?.likeCount).toBe(1);
    expect(client.getQueryData<typeof initial>([...queryKeys.posts(viewer, viewer), "alice"])?.pages[0]?.items[0]?.isLiked).toBe(true);
    await act(async () => { serverCommitted = true; reject(new Error("response lost after server commit")); });
    await vi.waitFor(() => expect(mock.likeState).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pages[0]?.items[0]?.likeCount).toBe(2));
    expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pageParams).toEqual([null]);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("late like response after session deactivation cannot change feed cache", async () => {
  mock.active = true; mock.like.mockReset(); let resolve!: (value: { likeCount: number; isLiked: boolean }) => void;
  mock.like.mockReturnValue(new Promise((done) => { resolve = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  const initial = { pages: [{ items: [confirmedPost], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(viewer), initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Like post"]')!);
    await vi.waitFor(() => expect(mock.like).toHaveBeenCalledOnce());
    mock.active = false; client.setQueryData(queryKeys.feed(viewer), initial);
    await act(async () => { resolve({ likeCount: 10, isLiked: true }); });
    expect(client.getQueryData(queryKeys.feed(viewer))).toEqual(initial);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); mock.active = true; }
});

test("confirmed like uses server count; failed recovery locks retry", async () => {
  mock.active = true; mock.like.mockReset(); mock.likeState.mockReset();
  mock.like.mockResolvedValueOnce({ likeCount: 5, isLiked: true }).mockRejectedValueOnce(new Error("network"));
  mock.likeState.mockRejectedValueOnce(new Error("offline"));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  const initial = { pages: [{ items: [confirmedPost], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(viewer), initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Like post"]')!);
    await vi.waitFor(() => expect(client.getQueryData<typeof initial>(queryKeys.feed(viewer))?.pages[0]?.items[0]?.likeCount).toBe(5));
    // Mimic the list re-render after the cache updates.
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={{ ...confirmedPost, likeCount: 5, isLiked: true }} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="Unlike post"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("Reload to try again"));
    expect(host.querySelector<HTMLButtonElement>('[aria-label="Unlike post"]')?.disabled).toBe(true);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("confirmed creation updates only the viewer feed and preserves pagination", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockResolvedValue(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient();
  const viewer = confirmedPost.author.id; const older = { ...confirmedPost, id: "33333333-3333-4333-8333-333333333333", createdAt: "2025-01-01T00:00:00Z" }; const initial = { pages: [{ items: [older], nextCursor: "opaque" }], pageParams: [null] };
  client.setQueryData(queryKeys.feed(viewer), initial); client.setQueryData(queryKeys.feed("another"), initial);
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostComposer /></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "hello"); await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(client.getQueryData<{ pages: { items: typeof confirmedPost[]; nextCursor: string }[] }>(queryKeys.feed(viewer))?.pages[0]?.items).toEqual([confirmedPost, older]));
    expect(client.getQueryData(queryKeys.feed("another"))).toEqual(initial);
    expect(client.getQueryData<{ pageParams: unknown[] }>(queryKeys.feed(viewer))?.pageParams).toEqual([null]);
    expect(client.getQueryState(queryKeys.feed(viewer))?.isInvalidated).toBe(true);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("successful deletion removes a post from every feed page and invalidates profile and feed", async () => {
  mock.active = true; mock.remove.mockReset(); mock.remove.mockResolvedValue(undefined);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
  client.setQueryData(queryKeys.feed(viewer), { pages: [{ items: [confirmedPost], nextCursor: "opaque" }, { items: [confirmedPost], nextCursor: null }], pageParams: [null, "opaque"] });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
    await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="More"]')!);
    await userEvent.click(Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((item) => item.textContent?.includes("Delete post"))!);
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await userEvent.click(Array.from(dialog.querySelectorAll("button")).find((item) => item.textContent === "Delete post")!);
    await vi.waitFor(() => expect(client.getQueryData<{ pages: { items: unknown[] }[] }>(queryKeys.feed(viewer))?.pages.map((page) => page.items.length)).toEqual([0, 0]));
    expect(client.getQueryData<{ pageParams: unknown[] }>(queryKeys.feed(viewer))?.pageParams).toEqual([null, "opaque"]);
    expect(client.getQueryState(queryKeys.feed(viewer))?.isInvalidated).toBe(true);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("failed and late deletion never modify feed cache", async () => {
  for (const late of [false, true]) {
    mock.active = true; mock.remove.mockReset();
    let finish!: () => void;
    if (late) mock.remove.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    else mock.remove.mockRejectedValue(new Error("network"));
    const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient(); const viewer = confirmedPost.author.id;
    const initial = { pages: [{ items: [confirmedPost], nextCursor: null }], pageParams: [null] }; client.setQueryData(queryKeys.feed(viewer), initial);
    try {
      await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={confirmedPost} viewerId={viewer} /></QueryClientProvider>));
      await userEvent.click(host.querySelector<HTMLButtonElement>('[aria-label="More"]')!);
      await userEvent.click(Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((item) => item.textContent?.includes("Delete post"))!);
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
      await userEvent.click(Array.from(dialog.querySelectorAll("button")).find((item) => item.textContent === "Delete post")!);
      if (late) { await vi.waitFor(() => expect(mock.remove).toHaveBeenCalledOnce()); mock.active = false; await act(async () => { finish(); }); }
      else await vi.waitFor(() => expect(dialog.textContent).toContain("Could not confirm deletion"));
      expect(client.getQueryData(queryKeys.feed(viewer))).toEqual(initial);
      expect(client.getQueryState(queryKeys.feed(viewer))?.isInvalidated).toBe(false);
    } finally { await act(async () => root.unmount()); client.clear(); host.remove(); mock.active = true; }
  }
});

test("shared composer keeps a draft, confirms discard and closes after success", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockResolvedValue(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposerProvider><PostComposer /><ComposeTrigger placement="mobile" /></PostComposerProvider></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "shared draft");
    const trigger = host.querySelector<HTMLButtonElement>('[aria-label="Compose post"]')!;
    await act(async () => { trigger.click(); });
    let dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.querySelector("textarea")?.value).toBe("shared draft");
    await userEvent.click(dialog.querySelector<HTMLButtonElement>('[aria-label="Close compose dialog"]')!);
    const confirm = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((element) => element.textContent?.includes("Discard post?"))!;
    await userEvent.click(Array.from(confirm.querySelectorAll("button")).find((button) => button.textContent === "Keep writing")!);
    dialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((element) => element.textContent?.includes("Compose post"))!;
    expect(dialog.querySelector("textarea")?.value).toBe("shared draft");
    await userEvent.click(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(mock.create).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    expect(host.querySelector("textarea")?.value).toBe("");
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("dialog retry preserves an uncertain submission across both entry points", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposerProvider><PostComposer /><ComposeTrigger placement="mobile" /></PostComposerProvider></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "uncertain draft");
    await act(async () => { host.querySelector<HTMLButtonElement>('[aria-label="Compose post"]')!.click(); });
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await userEvent.click(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(dialog.textContent).toContain("result is uncertain"));
    expect(host.querySelector("textarea")?.disabled).toBe(true);
    await userEvent.click(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!);
    await vi.waitFor(() => expect(mock.create).toHaveBeenCalledTimes(2));
    expect(mock.create.mock.calls[0]?.slice(1)).toEqual(mock.create.mock.calls[1]?.slice(1));
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("definite initial rejection unlocks the original draft for editing", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new ApiClientError("VALIDATION_ERROR", 400, "safe")).mockResolvedValueOnce(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposer /></QueryClientProvider>));
    const field = host.querySelector("textarea")!; await userEvent.fill(field, "draft");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("draft is available to edit"));
    expect(field.disabled).toBe(false); expect(field.value).toBe("draft");
    await userEvent.fill(field, "edited draft"); expect(field.value).toBe("edited draft");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("published"));
    expect(mock.create.mock.calls[1]?.[1]).toBe("edited draft");
    expect(mock.create.mock.calls[1]?.[2]).not.toBe(mock.create.mock.calls[0]?.[2]);
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("composer retries an ambiguous submission with the original content and key", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposer /></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "hello 😀");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("result is uncertain"));
    expect(host.querySelector("textarea")?.disabled).toBe(true);
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("published"));
    expect(mock.create).toHaveBeenCalledTimes(2);
    expect(mock.create.mock.calls[0]?.slice(1)).toEqual(mock.create.mock.calls[1]?.slice(1));
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("a rejection after an ambiguous attempt keeps the original key locked", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new ApiClientError("NETWORK_ERROR", null, "safe")).mockRejectedValueOnce(new ApiClientError("UNAUTHORIZED", 401, "safe")).mockResolvedValueOnce(confirmedPost);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposer /></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "original");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("result is uncertain"));
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(mock.create).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(host.textContent).toContain("result is uncertain"));
    expect(host.querySelector("textarea")?.disabled).toBe(true);
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("published"));
    expect(mock.create.mock.calls[0]?.slice(1)).toEqual(mock.create.mock.calls[1]?.slice(1));
    expect(mock.create.mock.calls[1]?.slice(1)).toEqual(mock.create.mock.calls[2]?.slice(1));
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("composer uses a subtle keyboard-only focus treatment", async () => {
  mock.active = true; const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposer /></QueryClientProvider>));
    const field = host.querySelector("textarea")!;
    await userEvent.click(field);
    expect(field.className).toContain("focus-visible:shadow-none");
    await userEvent.keyboard("{Tab}");
    expect(field.className).toContain("focus-visible:shadow-[inset_0_-2px_0_var(--muted-foreground)]");
    await userEvent.click(field);
    expect(field.className).toContain("focus-visible:shadow-none");
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("late post creation after session deactivation cannot update the new session cache", async () => {
  mock.active = true; mock.create.mockReset();
  let resolve!: (value: object) => void;
  mock.create.mockReturnValue(new Promise<object>((done) => { resolve = done; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostComposer /></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "pending post");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(mock.create).toHaveBeenCalledOnce());
    mock.active = false;
    await act(async () => { resolve({}); await Promise.resolve(); });
    expect(host.textContent).not.toContain("published");
    expect(invalidate).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); host.remove(); mock.active = true; }
});

test("pending submission is disabled and late rejection after deactivation has no effects", async () => {
  mock.active = true; mock.create.mockReset();
  let reject!: (error: Error) => void;
  mock.create.mockReturnValue(new Promise<object>((_resolve, fail) => { reject = fail; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<QueryClientProvider client={new QueryClient()}><PostComposer /></QueryClientProvider>));
    await userEvent.fill(host.querySelector("textarea")!, "pending");
    const button = host.querySelector('button[type="submit"]') as HTMLButtonElement;
    await userEvent.click(button); await vi.waitFor(() => expect(mock.create).toHaveBeenCalledOnce());
    expect(button.disabled).toBe(true); expect(host.querySelector("textarea")?.disabled).toBe(true);
    await act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(mock.create).toHaveBeenCalledOnce();
    mock.active = false;
    await act(async () => { reject(new ApiClientError("VALIDATION_ERROR", 400, "safe")); await Promise.resolve(); });
    expect(host.textContent).not.toContain("draft is available");
    expect(host.textContent).not.toContain("result is uncertain");
  } finally { await act(async () => root.unmount()); host.remove(); mock.active = true; }
});


test("image-only post retries creation with the same uploaded asset and operation key", async () => {
  mock.active = true; mock.upload.mockReset().mockResolvedValue({ id: "44444444-4444-4444-8444-444444444444" });
  mock.create.mockReset().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({ ...confirmedPost, content: "", image: { url: "https://example.com/image.png", altText: "A view" } });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient();
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostComposer /></QueryClientProvider>));
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    const transfer = new DataTransfer(); transfer.items.add(await pngFixture());
    await act(async () => { input.files = transfer.files; input.dispatchEvent(new Event("change", { bubbles: true })); });
    await vi.waitFor(() => expect(host.querySelector('img[alt="Selected image preview"]')).not.toBeNull());
    await userEvent.fill(host.querySelector<HTMLTextAreaElement>('textarea[id$="-alt"]')!, "A view");
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("Retry post"));
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    await vi.waitFor(() => expect(host.textContent).toContain("Your post was published"));
    expect(mock.upload).toHaveBeenCalledTimes(1); expect(mock.create).toHaveBeenCalledTimes(2);
    expect(mock.create.mock.calls[0]![2]).toBe(mock.create.mock.calls[1]![2]);
    expect(mock.create.mock.calls[1]!.slice(1)).toEqual(["", mock.create.mock.calls[0]![2], "44444444-4444-4444-8444-444444444444", "A view"]);
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("post image renders accessible alternative text and graceful failure", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient();
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostCard post={{ ...confirmedPost, image: { url: "https://example.com/image.png", altText: "A view" } }} viewerId={confirmedPost.author.id} /></QueryClientProvider>));
    const image = host.querySelector<HTMLImageElement>('img[alt="A view"]')!; expect(image).not.toBeNull();
    await act(async () => image.dispatchEvent(new Event("error"))); expect(host.textContent).toContain("Image unavailable");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});


test("composer rejects unsupported and oversized images and allows preview removal", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient();
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><PostComposer /></QueryClientProvider>));
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    async function select(file: File) { const transfer = new DataTransfer(); transfer.items.add(file); await act(async () => { input.files = transfer.files; input.dispatchEvent(new Event("change", { bubbles: true })); }); }
    await select(new File(["x"], "bad.gif", { type: "image/gif" })); expect(host.textContent).toContain("Choose a JPEG");
    await select(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.png", { type: "image/png" })); expect(host.textContent).toContain("up to 5 MiB");
    await select(await pngFixture()); await vi.waitFor(() => expect(host.querySelector('img[alt="Selected image preview"]')).not.toBeNull());
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Remove image")!);
    expect(host.querySelector('img[alt="Selected image preview"]')).toBeNull();
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});


test("image preparation downsizes high-resolution JPEG within axis and pixel limits", async () => {
  const { prepareImage } = await import("../lib/prepare-image");
  const canvas = document.createElement("canvas"); canvas.width = 5692; canvas.height = 3795;
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), "image/jpeg", 0.7));
  const image = new File([blob], "photo.jpg", { type: "image/jpeg" }); const result = await prepareImage(image, "post");
  const bitmap = await createImageBitmap(result); expect(bitmap.width).toBeLessThanOrEqual(4096); expect(bitmap.height).toBeLessThanOrEqual(4096); expect(bitmap.width * bitmap.height).toBeLessThanOrEqual(16_000_000);
  expect(Math.abs(bitmap.width / bitmap.height - 5692 / 3795)).toBeLessThan(0.002); expect(result.size).toBeLessThanOrEqual(5_242_880); bitmap.close(); canvas.width = 0; canvas.height = 0;
});

test("image preparation preserves compliant images and rejects invalid, animated and over-limit input", async () => {
  const { prepareImage, inspectImage } = await import("../lib/prepare-image");
  const file = await pngFixture(); expect(await prepareImage(file, "post")).toBe(file);
  await expect(prepareImage(new File(["bad"], "bad.png", { type: "image/png" }), "post")).rejects.toThrow();
  await expect(prepareImage(new File([new Uint8Array(2_097_153)], "large.png", { type: "image/png" }), "avatar")).rejects.toThrow(/2 MiB/);
  const bytes = new Uint8Array(await file.arrayBuffer()); const animation = new Uint8Array(bytes.length + 12); animation.set(bytes.subarray(0, 33)); animation.set([0,0,0,0,97,99,84,76,0,0,0,0], 33); animation.set(bytes.subarray(33),45);
  expect(() => inspectImage(animation, "image/png")).toThrow(/Animated/);
});


test("image preparation rejects a resized output over the upload limit", async () => {
  const { prepareImage } = await import("../lib/prepare-image");
  const canvas = document.createElement("canvas"); canvas.width = 4100; canvas.height = 32;
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), "image/jpeg"));
  const original = HTMLCanvasElement.prototype.toBlob;
  try {
    HTMLCanvasElement.prototype.toBlob = function (callback) { callback(new Blob([new Uint8Array(5_242_881)], { type: "image/jpeg" })); };
    await expect(prepareImage(new File([blob], "wide.jpg", { type: "image/jpeg" }), "post")).rejects.toThrow(/resized image exceeds/);
  } finally { HTMLCanvasElement.prototype.toBlob = original; canvas.width = 0; canvas.height = 0; }
});
