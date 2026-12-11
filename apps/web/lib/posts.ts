import { z } from "zod";
import type { ApiPaginated, LikeState, Post, Reply } from "@twitter-clone/shared";
import type { createApiClient } from "@/lib/api-client";
import { ApiClientError } from "@/lib/api-client";

const authorSchema = z.object({ id: z.string().uuid(), username: z.string().regex(/^[a-z0-9_]{3,15}$/), displayName: z.string().min(1), avatarUrl: z.string().url().refine((v) => /^https?:/i.test(v)).nullable() }).strict();
const postSchema = z.object({ id: z.string().uuid(), content: z.string(), createdAt: z.string().refine((v) => Number.isFinite(Date.parse(v))), likeCount: z.number().int().nonnegative().safe(), isLiked: z.boolean(), replyCount: z.number().int().nonnegative().safe(), image: z.object({ url: z.string().url().refine((v) => /^https?:/i.test(v)), altText: z.string().nullable() }).strict().optional(), author: authorSchema }).strict();
const replySchema = z.object({ id: z.string().uuid(), postId: z.string().uuid(), content: z.string(), createdAt: z.string().refine((v) => Number.isFinite(Date.parse(v))), author: authorSchema }).strict();
const replyPageSchema = z.object({ items: z.array(replySchema).max(20), nextCursor: z.string().min(1).max(512).nullable() }).strict();
const likeSchema = z.object({ likeCount: z.number().int().nonnegative().safe(), isLiked: z.boolean() }).strict();
const pageSchema = z.object({ items: z.array(postSchema), nextCursor: z.string().min(1).max(512).nullable() }).strict();
const feedPageSchema = pageSchema.extend({ items: z.array(postSchema).max(20) });
type Page = ApiPaginated<Post>["data"];
export const isPost = (value: unknown): value is Post => postSchema.safeParse(value).success;
export const isPostPage = (value: unknown): value is Page => pageSchema.safeParse(value).success;
export const isFeedPage = (value: unknown): value is Page => feedPageSchema.safeParse(value).success;
export const validPostContent = (value: string) => value.isWellFormed() && !value.includes("\0") && Array.from(value).length <= 280 && !/^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u.test(value);
// Only errors known to occur before insertion qualify. A rejection on a retry
// cannot resolve the outcome of any earlier ambiguous request.
export function isDefinitePostRejection(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) return false;
  if (error.status === null) return ["AUTH_UNAVAILABLE", "INVALID_CONFIGURATION", "INVALID_REQUEST"].includes(error.code);
  return (error.status === 400 && ["INVALID_REQUEST", "VALIDATION_ERROR"].includes(error.code)) ||
    (error.status === 401 && error.code === "AUTH_REQUIRED") ||
    (error.status === 413 && error.code === "PAYLOAD_TOO_LARGE");
}
type Api = ReturnType<typeof createApiClient>;
export function fetchPost(api: Api, id: string, signal: AbortSignal) {
  return api.request(`/api/posts/${encodeURIComponent(id)}`, isPost, { signal });
}
export function fetchReplies(api: Api, id: string, cursor: string | null, signal: AbortSignal) {
  return api.request(`/api/posts/${encodeURIComponent(id)}/replies${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, (value): value is ApiPaginated<Reply>["data"] => replyPageSchema.safeParse(value).success, { signal });
}
export function createReply(api: Api, id: string, content: string, key: string) {
  return api.request(`/api/posts/${encodeURIComponent(id)}/replies`, (value): value is Reply => replySchema.safeParse(value).success, { method: "POST", body: { content }, idempotencyKey: key });
}
export function deleteReply(api: Api, id: string) {
  return api.request(`/api/replies/${encodeURIComponent(id)}`, (value): value is undefined => value === undefined, { method: "DELETE", expectNoContent: true });
}
export function fetchLikeState(api: Api, id: string) {
  return api.request(`/api/posts/${encodeURIComponent(id)}/like`, (v): v is LikeState => likeSchema.safeParse(v).success);
}
export function setLike(api: Api, id: string, liked: boolean) {
  return api.request(`/api/posts/${encodeURIComponent(id)}/like`, (v): v is LikeState => likeSchema.safeParse(v).success, { method: liked ? "PUT" : "DELETE" });
}
export function fetchFeed(api: Api, cursor: string | null, signal: AbortSignal) {
  return api.request(`/api/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, isFeedPage, { signal });
}
export function fetchPosts(api: Api, username: string, cursor: string | null, signal: AbortSignal) {
  return api.request(`/api/profiles/${encodeURIComponent(username)}/posts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, isPostPage, { signal });
}
export function uploadPostImage(api: Api, file: File, key: string) {
  const body = new FormData(); body.append("file", file);
  return api.request("/api/media/post-images", (value): value is { id: string } => z.object({ id: z.string().uuid() }).strict().safeParse(value).success, { method: "POST", body, idempotencyKey: key });
}
export function createPost(api: Api, content: string, key: string, mediaId?: string, imageAltText?: string | null) {
  return api.request("/api/posts", isPost, { method: "POST", body: { content, ...(mediaId ? { mediaId, imageAltText: imageAltText ?? null } : {}) }, idempotencyKey: key });
}
export function deletePost(api: Api, id: string) {
  return api.request(`/api/posts/${encodeURIComponent(id)}`, (value): value is undefined => value === undefined, { method: "DELETE", expectNoContent: true });
}
