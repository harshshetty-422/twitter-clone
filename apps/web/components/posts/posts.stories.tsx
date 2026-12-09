import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import preview from "../../.storybook/preview";
import { PostCard } from "./post-card";
import { PostComposer } from "./post-composer";
import { expect, within, waitFor } from "storybook/test";

const post = { id: "11111111-1111-4111-8111-111111111111", content: "A little update from the project.\nThanks for reading!", createdAt: "2026-01-01T12:00:00Z", author: { id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex Rivera", avatarUrl: null } };
const meta = preview.meta({ title: "Posts/Post card", component: PostCard, decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><Story /></QueryClientProvider>] });
export const Owner = meta.story({ args: { post, viewerId: post.author.id }, play: async ({ canvas, userEvent }) => { const actions = canvas.getByRole("button", { name: "Post actions" }); await userEvent.click(actions); const body = within(document.body); await userEvent.click(body.getByRole("menuitem", { name: "Delete post" })); await waitFor(() => expect(body.getByRole("dialog", { name: "Delete post?" })).toBeVisible()); await userEvent.click(body.getByRole("button", { name: "Cancel" })); await waitFor(() => expect(actions).toHaveFocus()); } });
export const Visitor = meta.story({ args: { post, viewerId: "33333333-3333-4333-8333-333333333333" }, play: async ({ canvas }) => { await expect(canvas.queryByRole("button", { name: "Post actions" })).not.toBeInTheDocument(); } });
export const ComposerUnavailable = meta.story({ render: () => <PostComposer /> });
