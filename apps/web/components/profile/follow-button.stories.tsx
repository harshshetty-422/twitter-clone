import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, within, waitFor } from "storybook/test";
import preview from "../../.storybook/preview";
import { FollowButton } from "./follow-button";

const meta = preview.meta({ title: "Profile/Follow button", component: FollowButton, decorators: [(Story) => <QueryClientProvider client={new QueryClient()}><Story /></QueryClientProvider>], args: { viewerId: "11111111-1111-4111-8111-111111111111", targetId: "22222222-2222-4222-8222-222222222222", username: "alex", isFollowing: false } });
export const Follow = meta.story({});
export const Following = meta.story({ args: { isFollowing: true }, play: async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Following @alex" }); await userEvent.click(trigger);
  const dialog = within(document.body).getByRole("dialog", { name: "Unfollow @alex?" });
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Unfollow" })).toBeVisible());
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" })); await waitFor(() => expect(trigger).toHaveFocus());
} });
