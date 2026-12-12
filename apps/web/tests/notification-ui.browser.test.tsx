import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ userId: "a", active: true, page: vi.fn(), count: vi.fn(), one: vi.fn(), all: vi.fn() }));
vi.mock("@/components/query-provider", () => ({ usePrivateSession: () => ({ userId: mock.userId, isActive: () => mock.active, api: {} }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/notifications" }));
vi.mock("@/lib/notifications", async (original) => ({ ...(await original<typeof import("../lib/notifications")>()), fetchNotifications: mock.page, fetchUnreadCount: mock.count, markNotificationRead: mock.one, markAllNotificationsRead: mock.all }));
import { NotificationsView } from "../components/notifications/notifications-view";
import { ShellNavigation } from "../components/shell/shell-navigation";

const item = (id: string, type: "follow" | "like" | "reply", isRead = false) => ({ id, type, isRead, postId: type === "follow" ? null : "post-id", replyId: type === "reply" ? "reply-id" : null, createdAt: "2026-12-01T00:00:00Z", actor: { id: "actor", username: "alex", displayName: "Alex", avatarUrl: null } });
test("renders notifications, filters, pages, read actions and badge from authoritative queries", async () => {
  mock.active = true; mock.userId = "a"; let unread = true;
  mock.page.mockReset().mockImplementation(async (_api, filter, cursor) => ({ items: filter === "unread" ? (unread ? [item("1", "follow")] : []) : cursor ? [item("2", "reply", true)] : [item("1", "follow", !unread), item("3", "like", true)], nextCursor: filter === "all" && !cursor ? "more" : null }));
  mock.count.mockReset().mockImplementation(async () => ({ count: unread ? 101 : 0 }));
  mock.one.mockReset().mockImplementation(async () => { unread = false; return { ok: true }; });
  mock.all.mockReset().mockResolvedValue({ ok: true });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><ShellNavigation placement="mobile" username="alice" /><NotificationsView /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("followed you"));
    expect(host.textContent).toContain("liked your post"); expect(host.textContent).toContain("Unread");
    expect(host.querySelector('[data-notification-type="follow"]')?.getAttribute("data-read-state")).toBe("unread");
    expect(host.querySelector('[data-notification-type="like"]')?.getAttribute("data-read-state")).toBe("read");
    expect(host.querySelector('[data-notification-type="like"] svg path')?.getAttribute("d")).not.toBe(host.querySelector('[data-notification-type="follow"] svg path')?.getAttribute("d"));
    expect(host.querySelector('[data-notification-type="follow"] a button')).toBeNull();
    expect(host.querySelector('[role="tab"][data-state="active"]')?.textContent).toBe("All");
    expect(host.querySelector('a[href="/profile/alex"]')).not.toBeNull(); expect(host.querySelector('a[href="/post/post-id"]')).not.toBeNull();
    const readButton = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Mark as read")!; readButton.focus(); expect(document.activeElement).toBe(readButton);
    const nav = host.querySelector('a[aria-label="Notifications, 101 unread"]'); expect(nav?.textContent).toContain("99+"); expect(nav?.getAttribute("aria-current")).toBe("page");
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Load more")!);
    await vi.waitFor(() => expect(host.textContent).toContain("replied to your post"));
    expect(host.querySelector('[data-notification-type="reply"] a')?.getAttribute("href")).toBe("/post/post-id");
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Mark as read")!);
    await vi.waitFor(() => expect(host.querySelector('a[aria-label="Notifications, 101 unread"]')).toBeNull());
    expect(mock.one).toHaveBeenCalledWith(expect.anything(), "1");
    await userEvent.click(Array.from(host.querySelectorAll('[role="tab"]')).find((e) => e.textContent === "Unread") as HTMLElement);
    expect(host.querySelector('[role="tab"][data-state="active"]')?.textContent).toBe("Unread");
    await vi.waitFor(() => expect(host.textContent).toContain("no unread notifications"));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Mark all as read")!); expect(mock.all).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("an uncertain read action shows an error and allows retry after reconciliation", async () => {
  mock.active = true; mock.userId = "a"; mock.count.mockReset().mockResolvedValue({ count: 1 });
  mock.page.mockReset().mockResolvedValue({ items: [item("1", "follow")], nextCursor: null });
  mock.one.mockReset().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ ok: true });
  mock.all.mockReset();
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><NotificationsView /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("followed you"));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Mark as read")!);
    await vi.waitFor(() => expect(host.textContent).toContain("Could not confirm the read action"));
    await vi.waitFor(() => expect(Array.from(host.querySelectorAll("button")).some((b) => b.textContent === "Mark as read" && !b.disabled)).toBe(true));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Mark as read")!);
    await vi.waitFor(() => expect(mock.one).toHaveBeenCalledTimes(2));
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});

test("error retry and viewer-scoped session change do not show another account's notifications", async () => {
  mock.active = true; mock.userId = "a"; mock.count.mockReset().mockResolvedValue({ count: 0 });
  mock.page.mockReset().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ items: [item("a-private", "follow")], nextCursor: null }).mockResolvedValue({ items: [], nextCursor: null });
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await act(async () => root.render(<QueryClientProvider client={client}><NotificationsView /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelector('[role="alert"]')?.textContent).toContain("Could not load"));
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Try again")!);
    await vi.waitFor(() => expect(host.textContent).toContain("followed you"));
    mock.userId = "b"; await act(async () => root.render(<QueryClientProvider client={client}><NotificationsView /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain("no notifications yet")); expect(host.textContent).not.toContain("followed you");
  } finally { await act(async () => root.unmount()); client.clear(); host.remove(); }
});
