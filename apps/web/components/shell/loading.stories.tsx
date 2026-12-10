import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { HomeLoading, ShellLoading } from "./loading";
import { PostsLoading } from "@/components/posts/post-skeleton";

const meta = preview.meta({ title: "Shell/Loading states", component: HomeLoading });
export const Home = meta.story({ render: () => <HomeLoading />, play: async ({ canvas }) => { await expect(canvas.getByRole("status", { name: "Checking your session" })).toBeVisible(); } });
export const Shell = meta.story({ parameters: { layout: "fullscreen" }, render: () => <ShellLoading />, play: async ({ canvas }) => { await expect(canvas.getByRole("status", { name: "Checking your session" })).toBeVisible(); } });
export const Posts = meta.story({ render: () => <PostsLoading />, play: async ({ canvas }) => { const status = canvas.getByRole("status", { name: "Loading posts" }); await expect(status).toBeVisible(); await expect(status.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(2); } });
