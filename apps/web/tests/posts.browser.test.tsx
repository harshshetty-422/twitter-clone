import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ create: vi.fn(), active: true }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => ({ userId: "11111111-1111-4111-8111-111111111111", isActive: () => mock.active, api: {} }) }));
vi.mock("@/lib/posts", async (original) => ({ ...(await original<typeof import("../lib/posts")>()), createPost: mock.create }));
import { PostComposer, PostComposerProvider } from "../components/posts/post-composer";
import { ComposeTrigger } from "../components/posts/compose-trigger";
import { ApiClientError } from "../lib/api-client";

test("shared composer keeps a draft, confirms discard and closes after success", async () => {
  mock.active = true; mock.create.mockReset(); mock.create.mockResolvedValue({});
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
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({});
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
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new ApiClientError("VALIDATION_ERROR", 400, "safe")).mockResolvedValueOnce({});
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
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({});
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
  mock.active = true; mock.create.mockReset(); mock.create.mockRejectedValueOnce(new ApiClientError("NETWORK_ERROR", null, "safe")).mockRejectedValueOnce(new ApiClientError("UNAUTHORIZED", 401, "safe")).mockResolvedValueOnce({});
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
