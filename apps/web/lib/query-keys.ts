// viewerId is the verified user ID, never a username or an access token.
export const queryKeys = {
  profile: (viewerId: string, username: string) => ["user", viewerId, "profile", username] as const,
  posts: (viewerId: string, profileId: string) => ["user", viewerId, "posts", profileId] as const,
  post: (viewerId: string, postId: string) => ["user", viewerId, "post", postId] as const,
  feed: (viewerId: string) => ["user", viewerId, "feed"] as const,
  likes: (viewerId: string, postId: string) => ["user", viewerId, "likes", postId] as const,
  replies: (viewerId: string, postId: string) => ["user", viewerId, "replies", postId] as const,
  followers: (viewerId: string, profileId: string) => ["user", viewerId, "followers", profileId] as const,
  following: (viewerId: string, profileId: string) => ["user", viewerId, "following", profileId] as const,
  notifications: (viewerId: string) => ["user", viewerId, "notifications"] as const,
  notificationList: (viewerId: string, filter: "all" | "unread") => ["user", viewerId, "notifications", "list", filter] as const,
  notificationCount: (viewerId: string) => ["user", viewerId, "notifications", "count"] as const,
};
