import { z } from "zod";
import type { ApiPaginated, Notification, UnreadNotificationCount } from "@twitter-clone/shared";
import type { createApiClient } from "@/lib/api-client";

export type NotificationFilter = "all" | "unread";
export type NotificationPage = ApiPaginated<Notification>["data"];
type Api = ReturnType<typeof createApiClient>;
const uuid = z.string().uuid();
const actor = z.object({ id: uuid, username: z.string().regex(/^[a-z0-9_]{3,15}$/), displayName: z.string().min(1), avatarUrl: z.string().url().refine((url) => /^https?:/i.test(url)).nullable() }).strict();
const item = z.object({ id: uuid, type: z.enum(["follow", "like", "reply"]), postId: uuid.nullable(), replyId: uuid.nullable(), isRead: z.boolean(), createdAt: z.string().refine((value) => Number.isFinite(Date.parse(value))), actor }).strict().refine((value) => value.type === "follow" ? value.postId === null && value.replyId === null : value.type === "like" ? value.postId !== null && value.replyId === null : value.postId !== null && value.replyId !== null);
const page = z.object({ items: z.array(item).max(20), nextCursor: z.string().min(1).max(512).nullable() }).strict();
const count = z.object({ count: z.number().int().nonnegative().safe() }).strict();
const ok = z.object({ ok: z.literal(true) }).strict();
export const isNotificationPage = (value: unknown): value is NotificationPage => page.safeParse(value).success;
export const isUnreadNotificationCount = (value: unknown): value is UnreadNotificationCount => count.safeParse(value).success;
const isOk = (value: unknown): value is { ok: true } => ok.safeParse(value).success;

export function fetchNotifications(api: Api, filter: NotificationFilter, cursor: string | null, signal: AbortSignal) {
  const params = new URLSearchParams({ filter }); if (cursor) params.set("cursor", cursor);
  return api.request(`/api/notifications?${params}`, isNotificationPage, { signal });
}
export function fetchUnreadCount(api: Api, signal: AbortSignal) {
  return api.request("/api/notifications/unread-count", isUnreadNotificationCount, { signal });
}
export function markNotificationRead(api: Api, id: string) {
  return api.request(`/api/notifications/${encodeURIComponent(uuid.parse(id))}/read`, isOk, { method: "PATCH" });
}
export function markAllNotificationsRead(api: Api) {
  return api.request("/api/notifications/read-all", isOk, { method: "PATCH" });
}

export function uniqueNotifications(pages: NotificationPage[]): Notification[] {
  const seen = new Set<string>();
  return pages.flatMap((entry) => entry.items).filter((entry) => { if (seen.has(entry.id)) return false; seen.add(entry.id); return true; });
}
