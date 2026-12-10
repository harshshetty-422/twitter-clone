import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ProfileLoading, ProfileProblem, ProfileView } from "./profile-view";
import { Button } from "@/components/ui/button";

const profile = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex Rivera", bio: "Hello there", avatarUrl: null, followerCount: 12, followingCount: 4, isFollowing: false };
const meta = preview.meta({ title: "Profile/Profile view", component: ProfileView, tags: ["autodocs"] });
export const Owner = meta.story({ args: { profile, viewerId: profile.id, editControl: <Button>Edit profile</Button> }, play: async ({ canvas }) => { await expect(canvas.getByRole("button", { name: "Edit profile" })).toBeEnabled(); await expect(canvas.getByText("@alex")).toBeVisible(); } });
export const Visitor = meta.story({ args: { profile, viewerId: "22222222-2222-4222-8222-222222222222" }, play: async ({ canvas }) => { await expect(canvas.queryByRole("button", { name: /edit profile/i })).not.toBeInTheDocument(); } });
export const NoBioOrCounts = meta.story({ args: { profile: { ...profile, bio: null, followerCount: 0, followingCount: 0, isFollowing: false }, viewerId: profile.id }, play: async ({ canvas }) => { await expect(canvas.getByRole("img", { name: "Alex Rivera" })).toBeVisible(); await expect(canvas.getAllByText("0")).toHaveLength(2); } });
export const Loading = meta.story({ render: () => <ProfileLoading />, play: async ({ canvas }) => { const status = canvas.getByRole("status", { name: "Loading profile" }); await expect(status).toBeVisible(); await expect(status.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(10); await expect(status.querySelectorAll('[data-slot="skeleton"][aria-hidden="true"]').length).toBeGreaterThan(10); } });
export const Error = meta.story({ render: () => <ProfileProblem onRetry={() => {}} />, play: async ({ canvas, userEvent }) => { await expect(canvas.getByRole("alert")).toBeVisible(); await userEvent.click(canvas.getByRole("button", { name: "Try again" })); } });
export const NotFound = meta.story({ render: () => <ProfileProblem notFound />, play: async ({ canvas }) => { await expect(canvas.getByRole("heading", { name: "Profile not found" })).toBeVisible(); await expect(canvas.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument(); } });
