import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ShellNavigation } from "./shell-navigation";

const meta = preview.meta({ title: "Shell/Navigation", component: ShellNavigation, tags: ["autodocs"] });
export const Desktop = meta.story({ args: { placement: "desktop", username: "alex_rivera" }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/" } } }, play: async ({ canvas, userEvent }) => {
  const home = canvas.getByRole("link", { name: "Home" });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(canvas.getByRole("button", { name: "Notifications (coming soon)" })).toBeDisabled();
  await expect(canvas.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile/alex_rivera");
  await userEvent.tab(); await expect(home).toHaveFocus();
} });
export const Mobile = meta.story({ args: { placement: "mobile", username: "alex_rivera" }, play: async ({ canvas }) => {
  await expect(canvas.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Notifications (coming soon)" })).toBeDisabled();
} });
