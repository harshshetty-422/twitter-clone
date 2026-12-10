import { expect, within } from "storybook/test";
import preview from "../../.storybook/preview";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "./app-shell";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PostComposer } from "@/components/posts/post-composer";

const meta = preview.meta({ title: "Shell/Application shell", component: AppShell, tags: ["autodocs"], parameters: { layout: "fullscreen" }, decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><ThemeProvider><Story /></ThemeProvider></QueryClientProvider>] });
export const Default = meta.story({ args: { account: { id: "story-alex", displayName: "Alex Rivera", username: "alex_rivera", avatarUrl: null }, children: <main id="main-content" tabIndex={-1}><h1>Home</h1><p>Your feed will appear here when it is ready.</p></main> }, play: async ({ canvas }) => {
  await expect(canvas.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
  await expect(canvas.getAllByRole("img", { name: "Alex Rivera" })[0]).toBeVisible();
} });
export const WithAvatar = meta.story({ args: { account: { id: "story-sam", displayName: "Sam Taylor", username: "sam_taylor", avatarUrl: "/globe.svg" }, children: <main id="main-content"><h1>Home</h1></main> } });
export const ComposeLayout = meta.story({ args: { account: { id: "story-alex", displayName: "Alex Rivera", username: "alex_rivera", avatarUrl: null }, children: <main id="main-content"><h1>Home</h1><div data-testid="inline-composer" className="hidden md:block"><PostComposer /></div></main> } });
export const ComposeDialog = meta.story({ args: { account: { id: "story-alex", displayName: "Alex Rivera", username: "alex_rivera", avatarUrl: null }, children: <main id="main-content"><h1>Home</h1></main> }, play: async ({ canvas, userEvent }) => {
  const trigger = canvas.getAllByRole("button", { name: "Compose post" }).find((button) => button.offsetParent !== null)!;
  await userEvent.click(trigger); const body = within(document.body);
  const dialog = await body.findByRole("dialog", { name: "Compose post" });
  await userEvent.type(within(dialog).getByRole("textbox", { name: "Create a post" }), "A draft");
  await userEvent.click(within(dialog).getByRole("button", { name: "Close compose dialog" }));
  const confirm = await body.findByRole("dialog", { name: "Discard post?" });
  await userEvent.click(within(confirm).getByRole("button", { name: "Discard" }));
  await expect(body.queryByRole("dialog", { name: "Compose post" })).not.toBeInTheDocument();
} });
