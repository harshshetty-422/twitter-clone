import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ShellNavigation } from "./shell-navigation";

const meta = preview.meta({ title: "Shell/Navigation", component: ShellNavigation, tags: ["autodocs"] });
export const Desktop = meta.story({ args: { placement: "desktop" }, play: async ({ canvas, userEvent }) => {
  const home = canvas.getByRole("link", { name: "Home" });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(canvas.getByRole("button", { name: "Notifications (coming soon)" })).toBeDisabled();
  await expect(canvas.getByRole("button", { name: "Profile (coming soon)" })).toBeDisabled();
  await userEvent.tab(); await expect(home).toHaveFocus();
} });
export const Mobile = meta.story({ args: { placement: "mobile" }, play: async ({ canvas }) => {
  await expect(canvas.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Notifications (coming soon)" })).toBeDisabled();
} });
