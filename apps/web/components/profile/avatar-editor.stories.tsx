import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, waitFor } from "storybook/test";
import preview from "../../.storybook/preview";
import { AvatarEditor } from "./avatar-editor";

const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex Rivera", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
const client = new QueryClient();
const meta = preview.meta({ title: "Profile/Avatar editor", component: AvatarEditor, args: { profile, disabled: false, onLockChange: () => {} }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/" } } }, decorators: [(Story) => <QueryClientProvider client={client}><Story /></QueryClientProvider>] });
export const Empty = meta.story({ play: async ({ canvas }) => { await expect(canvas.getByLabelText(/Choose a profile photo/)).toBeEnabled(); const avatar = canvas.getByRole("img", { name: "Alex Rivera" }); const bounds = avatar.parentElement!.getBoundingClientRect(); await expect(bounds.width).toBe(bounds.height); await expect(bounds.width).toBeGreaterThanOrEqual(96); await expect(canvas.queryByRole("button", { name: "Save photo" })).not.toBeInTheDocument(); } });
export const Disabled = meta.story({ args: { disabled: true }, play: async ({ canvas }) => { await expect(canvas.getByLabelText(/Choose a profile photo/)).toBeDisabled(); } });
export const PreviewAndCancel = meta.story({ play: async ({ canvas, userEvent }) => {
  const input = canvas.getByLabelText(/Choose a profile photo/) as HTMLInputElement;
  const imageCanvas = document.createElement("canvas"); imageCanvas.width = 2; imageCanvas.height = 2;
  const blob = await new Promise<Blob>((resolve) => imageCanvas.toBlob((value) => resolve(value!), "image/png"));
  await userEvent.upload(input, new File([blob], "avatar.png", { type: "image/png" }));
  await waitFor(() => expect(canvas.getByRole("button", { name: "Save photo" })).toBeEnabled());
  await userEvent.click(canvas.getByRole("button", { name: "Cancel selection" }));
  await expect(canvas.queryByRole("button", { name: "Save photo" })).not.toBeInTheDocument();
} });

export const ProfilePreview = meta.story({ args: { previewMode: true }, play: async ({ canvas }) => { await expect(canvas.getByRole("img", { name: "Alex Rivera" })).toBeVisible(); await expect(canvas.queryByLabelText(/Choose a profile photo/)).not.toBeInTheDocument(); await expect(canvas.queryByRole("button", { name: /photo|selection/i })).not.toBeInTheDocument(); } });
