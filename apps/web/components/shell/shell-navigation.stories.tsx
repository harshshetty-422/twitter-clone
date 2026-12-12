import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ShellNavigationView } from "./shell-navigation";

const meta = preview.meta({ title: "Shell/Navigation", component: ShellNavigationView, tags: ["autodocs"] });
export const Desktop = meta.story({ args: { placement: "desktop", username: "alex_rivera" }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/" } } }, play: async ({ canvas, userEvent }) => {
  const home = canvas.getByRole("link", { name: "Home" });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(canvas.getByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/notifications");
  await expect(canvas.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile/alex_rivera");
  await userEvent.tab(); await expect(home).toHaveFocus();
} });
export const Mobile = meta.story({ args: { placement: "mobile", username: "alex_rivera" }, play: async ({ canvas }) => {
  await expect(canvas.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/notifications");
} });
export const Unread = meta.story({ args: { placement: "desktop", username: "alex_rivera", unreadCount: 7 }, play: async ({ canvas }) => { await expect(canvas.getByRole("link", { name: "Notifications, 7 unread" })).toBeVisible(); } });
export const Overflow = meta.story({ args: { placement: "mobile", username: "alex_rivera", unreadCount: 120 }, play: async ({ canvas }) => { await expect(canvas.getByRole("link", { name: "Notifications, 120 unread" })).toHaveTextContent("99+"); } });
export const Zero = meta.story({ args: { placement: "desktop", username: "alex_rivera", unreadCount: 0 }, play: async ({ canvas }) => { await expect(canvas.getByRole("link", { name: "Notifications" })).toBeVisible(); } });
