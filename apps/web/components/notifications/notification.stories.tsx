import preview from "../../.storybook/preview";
import { NotificationItem } from "./notification-item";
import { NotificationsEmpty, NotificationsError, NotificationsLoading } from "./notification-states";
import type { Notification } from "@twitter-clone/shared";
import { expect, fn, waitFor } from "storybook/test";
import { page } from "vitest/browser";
import { Tabs } from "@/components/ui/tabs";
import { NotificationTabs } from "./notification-tabs";

const sample: Notification = { id: "11111111-1111-4111-8111-111111111111", type: "follow", postId: null, replyId: null, isRead: false, createdAt: "2026-12-01T00:00:00Z", actor: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex Rivera", avatarUrl: null } };
const meta = preview.meta({ title: "Notifications/Item", component: NotificationItem, args: { notification: sample, onMarkRead: fn() } });
export const FollowUnread = meta.story({ play: async ({ canvas, userEvent }) => { const link = canvas.getByRole("link", { name: /followed you/ }); await expect(link).toHaveAttribute("href", "/profile/alex"); const icon = link.querySelector("svg")!; await expect(icon).toHaveAttribute("fill", "none"); await expect(icon).toHaveAttribute("stroke-width", "2"); await expect(icon.getBoundingClientRect().width).toBe(28); await expect(getComputedStyle(icon).color).toBe("rgb(29, 155, 240)"); await userEvent.tab(); await expect(link).toHaveFocus(); const before = getComputedStyle(link).backgroundColor; await page.getByRole("link", { name: /followed you/ }).hover(); await waitFor(() => expect(getComputedStyle(link).backgroundColor).not.toBe(before)); await expect(canvas.getByText("Unread notification")).toHaveClass("sr-only"); await expect(canvas.getByRole("button", { name: /mark notification/i })).toBeVisible(); } });
export const LikeRead = meta.story({ args: { notification: { ...sample, type: "like", postId: sample.id, isRead: true } }, play: async ({ canvas }) => { const link = canvas.getByRole("link", { name: /liked your post/ }); await expect(link).toHaveAttribute("href", `/post/${sample.id}`); const icon = link.querySelector("svg")!; await expect(icon).toHaveAttribute("fill", "none"); await expect(icon.getBoundingClientRect().width).toBe(28); await expect(getComputedStyle(icon).color).toBe("rgb(249, 24, 128)"); await expect(canvas.queryByRole("button", { name: /mark notification/i })).not.toBeInTheDocument(); } });
export const ReplyUnread = meta.story({ args: { notification: { ...sample, type: "reply", postId: sample.id, replyId: sample.actor.id } }, play: async ({ canvas }) => { const link = canvas.getByRole("link", { name: /replied to your post/ }); await expect(link).toHaveAttribute("href", `/post/${sample.id}`); const icon = link.querySelector("svg")!; await expect(icon).toHaveAttribute("fill", "none"); await expect(icon.getBoundingClientRect().width).toBe(28); await expect(getComputedStyle(icon).color).toBe("rgb(29, 155, 240)"); } });
export const Loading = meta.story({ render: () => <NotificationsLoading /> });
export const EmptyAll = meta.story({ render: () => <NotificationsEmpty filter="all" /> });
export const EmptyUnread = meta.story({ render: () => <NotificationsEmpty filter="unread" /> });
export const Error = meta.story({ render: () => <NotificationsError retry={() => {}} /> });
export const CompactReadAction = meta.story({ render: (args) => <div className="w-[320px] max-w-full"><NotificationItem {...args} /></div>, play: async ({ canvas, userEvent, args }) => { const link = canvas.getByRole("link", { name: /followed you/ }); const button = canvas.getByRole("button", { name: /mark notification/i }); const avatar = canvas.getByRole("img", { name: "Alex Rivera" }); const b = button.getBoundingClientRect(); const a = avatar.getBoundingClientRect(); await expect(b.height).toBeGreaterThanOrEqual(44); await expect(b.left).toBeGreaterThanOrEqual(a.right); await expect(link.contains(button)).toBe(false); await userEvent.click(button); await expect(args.onMarkRead).toHaveBeenCalledWith(sample.id); await expect(link).toHaveAttribute("href", "/profile/alex"); } });
export const TabLayouts = meta.story({ render: () => <div className="space-y-4">{["light", "dark"].flatMap((theme) => [320, 600].map((width) => <div key={`${theme}-${width}`} className={theme === "dark" ? "dark" : ""}><div data-testid={`${theme}-${width}-tabs`} style={{ width }} className="max-w-full bg-background text-foreground"><Tabs defaultValue="all"><NotificationTabs /></Tabs></div></div>))}</div>, play: async ({ canvas, userEvent }) => {
  for (const theme of ["light", "dark"]) for (const width of [320, 600]) {
    const container = canvas.getByTestId(`${theme}-${width}-tabs`); const tabs = Array.from(container.querySelectorAll<HTMLElement>('[role="tab"]')); const list = container.querySelector<HTMLElement>('[role="tablist"]')!;
    const [first, second] = tabs; if (!first || !second) throw new globalThis.Error("Missing tabs");
    const before = tabs.map((tab) => tab.getBoundingClientRect()); const underline = first.querySelector<HTMLElement>('[data-slot="notification-tab-underline"]')!;
    await expect(Math.abs(before[0]!.width - before[1]!.width)).toBeLessThan(1);
    await expect(before[0]!.height).toBe(52); await expect(before[1]!.height).toBe(52);
    await expect(Math.abs(before[0]!.width + before[1]!.width - list.getBoundingClientRect().width)).toBeLessThan(1);
    await expect(underline.getBoundingClientRect().width).toBeCloseTo(before[0]!.width, 0); await expect(underline.getBoundingClientRect().height).toBe(3); await expect(getComputedStyle(underline).borderRadius).toBe("0px"); await expect(getComputedStyle(underline).backgroundColor).toBe("rgb(29, 155, 240)");
    await userEvent.click(second); const after = tabs.map((tab) => tab.getBoundingClientRect());
    await expect(after[0]!.width).toBeCloseTo(before[0]!.width, 0); await expect(after[1]!.width).toBeCloseTo(before[1]!.width, 0);
    await expect(second).toHaveAttribute("data-state", "active"); await expect(getComputedStyle(second.querySelector<HTMLElement>('[data-slot="notification-tab-underline"]')!).backgroundColor).toBe("rgb(29, 155, 240)"); await expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
  }
} });
