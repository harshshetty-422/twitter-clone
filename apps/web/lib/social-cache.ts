import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { ProfileResponse } from "@twitter-clone/shared";
import type { SocialPage } from "@/lib/social";

// Invoked inside the originating session's effects.commit.
export function updateFollowCaches(cache: QueryClient, viewerId: string, targetId: string, following: boolean) {
  const delta = following ? 1 : -1;
  cache.setQueriesData<ProfileResponse>({ queryKey: ["user", viewerId, "profile"] }, (profile) => {
    if (!profile) return profile;
    if (profile.id === targetId && profile.isFollowing !== following) return { ...profile, isFollowing: following, followerCount: Math.max(0, profile.followerCount + delta) };
    if (profile.id === viewerId) return { ...profile, followingCount: Math.max(0, profile.followingCount + delta) };
    return profile;
  });
  for (const direction of ["followers", "following"] as const) {
    cache.setQueriesData<InfiniteData<SocialPage>>({ queryKey: ["user", viewerId, direction] }, (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map((item) => item.id === targetId ? { ...item, isFollowing: following } : item) })) }));
  }
}

export function reconcileFollowCaches(cache: QueryClient, viewerId: string) {
  for (const type of ["profile", "followers", "following"]) void cache.invalidateQueries({ queryKey: ["user", viewerId, type] });
}
