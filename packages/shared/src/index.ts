export type ApiSuccess<T> = { data: T };

export type ApiValidationIssue = { path: (string | number)[]; message: string };

export type ApiErrorCode =
  | "INVALID_REQUEST" | "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN"
  | "NOT_FOUND" | "CONFLICT" | "PAYLOAD_TOO_LARGE" | "RATE_LIMITED" | "INTERNAL_ERROR" | "SERVICE_UNAVAILABLE";

export type ApiError = {
  error: { code: ApiErrorCode; message: string; details?: ApiValidationIssue[] };
};

export type ApiPaginated<T> = ApiSuccess<{ items: T[]; nextCursor: string | null }>;

export type SocialListItem = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isFollowing: boolean;
  followsYou: boolean;
};

export interface Post {
  id: string;
  content: string;
  createdAt: string;
  likeCount: number;
  isLiked: boolean;
  replyCount: number;
  image?: { url: string; altText: string | null };
  author: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

export interface Reply {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  author: Post["author"];
}

export type LikeState = { likeCount: number; isLiked: boolean };

export type Notification = {
  id: string; type: "follow" | "like" | "reply"; postId: string | null;
  replyId: string | null; isRead: boolean; createdAt: string; actor: Post["author"];
};
export type UnreadNotificationCount = { count: number };

export type ProfileResponse = {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
};
