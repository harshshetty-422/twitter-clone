import { z } from "zod";
import type { ApiPaginated, SocialListItem } from "@twitter-clone/shared";
import type { createApiClient } from "@/lib/api-client";
import { isProfileResponse } from "@/lib/profile";

const itemSchema = z.object({
  id: z.string().uuid(), username: z.string().regex(/^[a-z0-9_]{3,15}$/),
  displayName: z.string().min(1), avatarUrl: z.string().url().refine((url) => /^https?:/i.test(url)).nullable(),
  isFollowing: z.boolean(), followsYou: z.boolean(),
}).strict();
const pageSchema = z.object({ items: z.array(itemSchema).max(20), nextCursor: z.string().min(1).max(512).nullable() }).strict();
export type SocialPage = ApiPaginated<SocialListItem>["data"];
export function isSocialPage(value: unknown): value is SocialPage { return pageSchema.safeParse(value).success; }
type Api = ReturnType<typeof createApiClient>;
export function fetchSocialPage(api: Api, username: string, direction: "followers" | "following", cursor: string | null, signal: AbortSignal) {
  return api.request(`/api/profiles/${encodeURIComponent(username)}/${direction}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, isSocialPage, { signal });
}
export function setFollowing(api: Api, username: string, following: boolean) {
  return api.request(`/api/profiles/${encodeURIComponent(username)}/follow`, isProfileResponse, { method: following ? "PUT" : "DELETE" });
}
