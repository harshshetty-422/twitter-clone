import { expect, fn } from "storybook/test";
import preview from "../../.storybook/preview";
import { ProfileEditForm } from "./profile-edit-form";

const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex Rivera", bio: "Hello", avatarUrl: null, followerCount: 2, followingCount: 1, isFollowing: false };
const meta = preview.meta({ title: "Profile/Edit form", component: ProfileEditForm, args: { profile, state: "idle", onSubmit: () => {} } });
export const Populated = meta.story({ play: async ({ canvas }) => { await expect(canvas.getByLabelText("Display name")).toHaveValue("Alex Rivera"); await expect(canvas.getByLabelText("Username")).toHaveValue("alex"); await expect(canvas.getByRole("button", { name: "Save changes" })).toBeDisabled(); } });
export const Invalid = meta.story({ play: async ({ canvas, userEvent }) => { const input = canvas.getByLabelText("Username"); await userEvent.clear(input); await userEvent.type(input, "AA"); await expect(input).toHaveAttribute("aria-invalid", "true"); await expect(canvas.getByRole("button", { name: "Save changes" })).toBeDisabled(); } });
export const Submitting = meta.story({ args: { state: "submitting" }, play: async ({ canvas }) => { await expect(canvas.getByRole("button", { name: "Saving..." })).toBeDisabled(); } });
export const Conflict = meta.story({ args: { state: "conflict" }, play: async ({ canvas }) => { await expect(canvas.getByRole("alert")).toHaveTextContent("username is unavailable"); } });
export const Recovery = meta.story({ args: { state: "uncertain" }, play: async ({ canvas }) => { await expect(canvas.getByRole("button", { name: "Return home and refresh" })).toBeEnabled(); } });
export const DuplicateSubmission = meta.story({ args: { onSubmit: fn() }, play: async ({ canvas, userEvent, args }) => { const input = canvas.getByLabelText("Display name"); await userEvent.clear(input); await userEvent.type(input, "New name"); await userEvent.dblClick(canvas.getByRole("button", { name: "Save changes" })); await expect(args.onSubmit).toHaveBeenCalledTimes(1); await expect(args.onSubmit).toHaveBeenCalledWith({ displayName: "New name" }); } });
