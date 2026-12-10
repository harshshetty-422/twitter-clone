import { ProtectedSocialPage } from "@/components/profile/protected-social-page";
export default function FollowingPage({ params }: { params: Promise<{ username: string }> }) { return <ProtectedSocialPage params={params} direction="following" />; }
