import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import preview from "../../.storybook/preview";
import { PostCard } from "./post-card";
import { PostComposer } from "./post-composer";
import { expect, within, waitFor } from "storybook/test";
import { page } from "vitest/browser";

const post = { id: "11111111-1111-4111-8111-111111111111", content: "A little update from the project.\nThanks for reading!", createdAt: "2026-01-01T12:00:00Z", likeCount: 0, isLiked: false, replyCount: 0, author: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex Rivera", avatarUrl: null } };
const meta = preview.meta({ title: "Posts/Post card", component: PostCard, decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><Story /></QueryClientProvider>] });
export const Owner = meta.story({ args: { post, viewerId: post.author.id }, play: async ({ canvas, userEvent }) => { await expect(getComputedStyle(canvas.getByRole("article")).borderBottomWidth).toBe("1px"); const actions = canvas.getByRole("button", { name: "More" }); actions.focus(); await expect(actions).toHaveFocus(); await expect(document.querySelector('[role="tooltip"]')).toBeNull(); await userEvent.keyboard("{Enter}"); const body = within(document.body); await userEvent.click(body.getByRole("menuitem", { name: "Delete post" })); await waitFor(() => expect(body.getByRole("dialog", { name: "Delete post?" })).toBeVisible()); await userEvent.click(body.getByRole("button", { name: "Cancel" })); await waitFor(() => expect(actions).toHaveFocus()); } });
export const WithImage = meta.story({ args: { post: { ...post, image: { url: "https://example.invalid/post-image.png", altText: "A sample image" } }, viewerId: post.author.id }, play: async ({ canvas }) => { await expect(canvas.getByRole("article")).toBeVisible(); } });
export const Visitor = meta.story({ args: { post, viewerId: "33333333-3333-4333-8333-333333333333" }, play: async ({ canvas }) => { await expect(canvas.queryByRole("button", { name: "More" })).not.toBeInTheDocument(); } });
export const ComposerUnavailable = meta.story({ render: () => <PostComposer /> });
export const TimelineDividers = meta.story({
  render: () => <div><PostCard post={post} viewerId={post.author.id} /><PostCard post={{ ...post, id: "44444444-4444-4444-8444-444444444444" }} viewerId={post.author.id} /></div>,
  play: async ({ canvas, userEvent }) => {
    const articles = canvas.getAllByRole("article");
    await expect(articles).toHaveLength(2);
    for (const article of articles) {
      await expect(getComputedStyle(article).borderBottomWidth).toBe("1px");
      await expect(getComputedStyle(article).borderTopWidth).toBe("0px");
    }
    await expect(articles[0]!.getBoundingClientRect().bottom).toBe(articles[1]!.getBoundingClientRect().top);
    const root = document.documentElement; const wasDark = root.classList.contains("dark");
    try {
      for (const dark of [false, true]) {
        root.classList.toggle("dark", dark);
        const before = getComputedStyle(articles[0]!).backgroundColor;
        await page.getByRole("article").first().hover();
        await waitFor(() => expect(getComputedStyle(articles[0]!).backgroundColor).not.toBe(before));
        const more = within(articles[0]!).getByRole("button", { name: "More" });
        const beforeButton = getComputedStyle(more).backgroundColor;
        await page.getByRole("button", { name: "More" }).first().hover();
        await waitFor(() => expect(getComputedStyle(more).backgroundColor).not.toBe(beforeButton));
        await waitFor(() => expect(getComputedStyle(more).color).toBe("rgb(29, 155, 240)"));
        await page.getByRole("article").last().hover();
      }
      const more = within(articles[0]!).getByRole("button", { name: "More" });
      const beforeButton = getComputedStyle(more).backgroundColor;
      await page.getByRole("button", { name: "More" }).first().hover();
      await waitFor(() => expect(getComputedStyle(more).backgroundColor).not.toBe(beforeButton));
      await waitFor(() => expect(getComputedStyle(more).color).toBe("rgb(29, 155, 240)"));
      await expect(document.querySelector('[role="tooltip"]')).toBeNull();
      await userEvent.click(more);
      await waitFor(() => expect(within(document.body).getByRole("menuitem", { name: "Delete post" })).toBeVisible());
      await expect(document.querySelector('[role="tooltip"]')).toBeNull();
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(more).toHaveFocus());
    } finally { root.classList.toggle("dark", wasDark); }
  },
});
