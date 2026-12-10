import type { Meta } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SocialListEmpty, SocialListError, SocialListLoading, SocialUserRow } from "./social-list";

const meta = { title: "Profile/Social list loading", component: SocialListLoading } satisfies Meta<typeof SocialListLoading>;
export default meta;
export const Loading = {};
export const EmptyFollowers = { render: () => <SocialListEmpty direction="followers" /> };
export const EmptyFollowing = { render: () => <SocialListEmpty direction="following" /> };
export const Error = { render: () => <SocialListError onRetry={() => {}} /> };
export const Person = { render: () => <QueryClientProvider client={new QueryClient()}><SocialUserRow viewerId="11111111-1111-4111-8111-111111111111" item={{ id: "22222222-2222-4222-8222-222222222222", username: "alex", displayName: "Alex Rivera", avatarUrl: null, isFollowing: false, followsYou: true }} /></QueryClientProvider> };
