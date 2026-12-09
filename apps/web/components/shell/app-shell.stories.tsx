import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "./app-shell";

const meta = preview.meta({ title: "Shell/Application shell", component: AppShell, tags: ["autodocs"], decorators: [(Story) => <ThemeProvider><Story /></ThemeProvider>] });
export const Default = meta.story({ args: { account: { id: "story-alex", displayName: "Alex Rivera", username: "alex_rivera", avatarUrl: null }, children: <main id="main-content" tabIndex={-1}><h1>Home</h1><p>Your feed will appear here when it is ready.</p></main> }, play: async ({ canvas }) => {
  await expect(canvas.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
  await expect(canvas.getAllByRole("img", { name: "Alex Rivera" })[0]).toBeVisible();
} });
export const WithAvatar = meta.story({ args: { account: { id: "story-sam", displayName: "Sam Taylor", username: "sam_taylor", avatarUrl: "/globe.svg" }, children: <main id="main-content"><h1>Home</h1></main> } });
