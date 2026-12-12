import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ active: true, userId: "a", page: vi.fn(), count: vi.fn(), one: vi.fn(), all: vi.fn() }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => ({ userId: mock.userId, isActive: () => mock.active, api: {} }) }));
vi.mock("@/lib/notifications", async (original) => ({ ...(await original<typeof import("../lib/notifications")>()), fetchNotifications: mock.page, fetchUnreadCount: mock.count, markNotificationRead: mock.one, markAllNotificationsRead: mock.all }));
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useUnreadNotificationCount } from "../components/notifications/use-notifications";

function Harness() {
  const all = useNotifications("all"), unread = useNotifications("unread"), count = useUnreadNotificationCount();
  const one = useMarkNotificationRead(), markAll = useMarkAllNotificationsRead();
  return <div><p>{all.items.map((item) => item.id).join(",")}</p><p>{unread.items.length}</p><p>{count.data?.count}</p><button onClick={() => void all.fetchNextPage()}>Next</button><button onClick={() => one.markRead("id")}>Read</button><button onClick={() => markAll.markAllRead()}>Read all</button></div>;
}
test("pagination and successful or failed mutations reconcile both filters and count", async () => {
  mock.active = true; mock.userId = "a"; mock.page.mockReset(); mock.count.mockReset(); mock.one.mockReset(); mock.all.mockReset();
  mock.page.mockImplementation(async (_api, filter, cursor) => ({ items: filter === "all" ? cursor ? [{ id: "first" }, { id: "second" }] : [{ id: "first" }] : [{ id: "unread" }], nextCursor: filter === "all" && !cursor ? "next" : null }));
  mock.count.mockResolvedValue({ count: 1 }); mock.one.mockResolvedValue({ ok: true }); mock.all.mockRejectedValue(new Error("uncertain"));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("first"));
    await userEvent.click(host.querySelectorAll("button")[0]!); await vi.waitFor(() => expect(host.textContent).toContain("first,second"));
    const before = mock.page.mock.calls.length; await userEvent.click(host.querySelectorAll("button")[1]!);
    await vi.waitFor(() => expect(mock.page.mock.calls.length).toBeGreaterThanOrEqual(before + 2));
    expect(host.textContent).not.toContain("first,second"); expect(mock.count.mock.calls.length).toBeGreaterThanOrEqual(2);
    const after = mock.page.mock.calls.length; await userEvent.click(host.querySelectorAll("button")[2]!);
    await vi.waitFor(() => expect(mock.page.mock.calls.length).toBeGreaterThanOrEqual(after + 2));
    expect(mock.one).toHaveBeenCalledOnce(); expect(mock.all).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("a mutation finishing after session deactivation cannot refresh another account", async () => {
  mock.active = true; mock.userId = "a"; mock.page.mockReset(); mock.count.mockReset(); mock.one.mockReset(); mock.all.mockReset();
  mock.page.mockResolvedValue({ items: [], nextCursor: null }); mock.count.mockResolvedValue({ count: 0 });
  let finish!: (value: { ok: true }) => void; mock.one.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><Harness /></QueryClientProvider>));
    await vi.waitFor(() => expect(mock.count).toHaveBeenCalled()); await userEvent.click(host.querySelectorAll("button")[1]!);
    await vi.waitFor(() => expect(mock.one).toHaveBeenCalledOnce());
    const calls = mock.page.mock.calls.length; mock.active = false;
    await act(async () => { finish({ ok: true }); }); await new Promise((resolve) => setTimeout(resolve, 30));
    expect(mock.page.mock.calls.length).toBe(calls);
    expect(client.getQueryData(["user", "b", "notifications", "count"])).toBeUndefined();
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); mock.active = true; }
});
