import { ProtectedSocialPage } from "@/components/profile/protected-social-page";
export default function FollowersPage({ params }: { params: Promise<{ username: string }> }) { return <ProtectedSocialPage params={params} direction="followers" />; }
