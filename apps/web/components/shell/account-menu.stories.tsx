import { expect, within, waitFor } from "storybook/test";
import preview from "../../.storybook/preview";
import { ThemeProvider } from "@/components/theme-provider";
import { AccountMenu } from "./account-menu";

const account = { id: "story-alex", displayName: "Alex Rivera with a long display name", username: "alex_rivera", avatarUrl: null };
const meta = preview.meta({ title: "Shell/Account menu", component: AccountMenu, decorators: [(Story) => <ThemeProvider><div className="flex min-h-[70vh] items-end"><Story /></div></ThemeProvider>] });
export const Default = meta.story({ args: { account }, play: async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Account menu for @alex_rivera" });
  await userEvent.click(trigger);
  const body = within(document.body);
  await expect(body.getByText("Current account")).toBeInTheDocument();
  await waitFor(() => expect(body.getByRole("menuitem", { name: "Log out @alex_rivera" })).toBeVisible());
  const probe = document.createElement("span"); probe.className = "bg-interaction-hover"; document.body.append(probe);
  const neutral = getComputedStyle(probe).backgroundColor; probe.remove();
  const logout = body.getByRole("menuitem", { name: "Log out @alex_rivera" });
  await userEvent.hover(logout); await waitFor(() => expect(getComputedStyle(logout).backgroundColor).toBe(neutral));
  const display = body.getByRole("menuitem", { name: /Display settings/ });
  await userEvent.hover(display); await waitFor(() => expect(getComputedStyle(display).backgroundColor).toBe(neutral));
  await waitFor(() => expect(body.getByRole("menuitemradio", { name: "Dark" })).toBeVisible());
  const dark = body.getByRole("menuitemradio", { name: "Dark" }); dark.focus();
  await waitFor(() => expect(getComputedStyle(dark).backgroundColor).toBe(neutral));
  const root = document.documentElement; const wasDark = root.classList.contains("dark");
  try {
    root.classList.add("dark");
    const darkProbe = document.createElement("span"); darkProbe.className = "bg-interaction-hover"; document.body.append(darkProbe);
    const darkNeutral = getComputedStyle(darkProbe).backgroundColor; darkProbe.remove();
    await waitFor(() => expect(getComputedStyle(dark).backgroundColor).toBe(darkNeutral));
    await expect(getComputedStyle(display).backgroundColor).toBe(darkNeutral);
  } finally { if (!wasDark) root.classList.remove("dark"); }
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
} });
