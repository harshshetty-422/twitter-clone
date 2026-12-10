"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { ApiClientError } from "@/lib/api-client";
import { fetchProfile } from "@/lib/profile";
import { queryKeys } from "@/lib/query-keys";
import { ProfileLoading, ProfileProblem, ProfileView } from "./profile-view";
import { ProfileEditDialog } from "./profile-edit-dialog";
import { ProfilePosts } from "@/components/posts/profile-posts";
import { FollowButton } from "./follow-button";

export function ProfileQuery({ viewerId, username }: { viewerId: string; username: string }) {
  const session = usePrivateSession();
  const query = useQuery({
    queryKey: queryKeys.profile(viewerId, username),
    enabled: !!session && session.userId === viewerId && session.isActive(),
    queryFn: ({ signal }) => {
      if (!session || session.userId !== viewerId || !session.isActive()) throw new ApiClientError("AUTH_REQUIRED", 401, "Authentication required.");
      return fetchProfile(session.api, username, signal);
    },
  });
  if (!session || session.userId !== viewerId || !session.isActive()) return <ProfileProblem />;
  if (!query.data) {
    if (query.isPending) return <ProfileLoading />;
    return <ProfileProblem notFound={query.error instanceof ApiClientError && query.error.status === 404 && query.error.code === "NOT_FOUND"} onRetry={() => { void query.refetch(); }} />;
  }
  const notFound = query.error instanceof ApiClientError && query.error.status === 404 && query.error.code === "NOT_FOUND";
  return <>
    <div>{query.isError && <ProfileProblem notFound={notFound} onRetry={() => { void query.refetch(); }} />}</div>
    <ProfileView hidden={query.isError} profile={query.data} viewerId={viewerId} editControl={query.data.id === viewerId ? <ProfileEditDialog profile={query.data} /> : <FollowButton viewerId={viewerId} targetId={query.data.id} username={query.data.username} isFollowing={query.data.isFollowing} />} posts={<ProfilePosts viewerId={viewerId} profileId={query.data.id} username={query.data.username} />} />
  </>;
}
