import { expect, within, waitFor } from "storybook/test";
import preview from "../../.storybook/preview";
import { ThemeProvider } from "@/components/theme-provider";
import { ShellAccountProvider } from "./account-context";
import { MobileAccountDrawer } from "./mobile-account-drawer";

const account = { id: "story-alex", username: "alex", displayName: "Alex Rivera", avatarUrl: null };
const meta = preview.meta({ title: "Shell/Mobile account drawer", component: MobileAccountDrawer, decorators: [(Story) => <ThemeProvider><ShellAccountProvider account={account}><Story /></ShellAccountProvider></ThemeProvider>] });
export const Default = meta.story({ play: async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Open account drawer for @alex" });
  trigger.focus(); await userEvent.keyboard("{Enter}");
  const body = within(document.body); const dialog = await body.findByRole("dialog", { name: "Account" });
  await expect(within(dialog).getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile/alex");
  await expect(within(dialog).getByRole("radio", { name: "Light" })).toBeVisible();
  await expect(within(dialog).getByRole("radio", { name: "Dark" })).toBeVisible();
  await expect(within(dialog).getByRole("radio", { name: "System" })).toBeVisible();
  await expect(within(dialog).getByRole("button", { name: "Sign out" })).toBeVisible();
  await userEvent.keyboard("{Escape}"); await waitFor(() => expect(trigger).toHaveFocus());
} });
