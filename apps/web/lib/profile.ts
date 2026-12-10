import { z } from "zod";
import type { ProfileResponse } from "@twitter-clone/shared";
import { onboardingSchema } from "@/lib/auth/onboarding";
import type { createApiClient } from "@/lib/api-client";

const safeText = (value: string, maximum: number) => value.isWellFormed() && !value.includes("\0") && Array.from(value).length <= maximum;
export const profileResponseSchema = z.object({
  id: z.string().uuid(),
  username: onboardingSchema.shape.username,
  displayName: onboardingSchema.shape.displayName,
  bio: z.string().refine((value) => safeText(value, 160)).nullable(),
  avatarUrl: z.string().url().refine((value) => { try { return ["https:", "http:"].includes(new URL(value).protocol); } catch { return false; } }).nullable(),
  followerCount: z.number().int().nonnegative().safe(),
  followingCount: z.number().int().nonnegative().safe(),
  isFollowing: z.boolean(),
}).strict();

export function isProfileResponse(value: unknown): value is ProfileResponse {
  return profileResponseSchema.safeParse(value).success;
}

export function fetchProfile(api: ReturnType<typeof createApiClient>, username: string, signal: AbortSignal) {
  return api.request(`/api/profiles/${encodeURIComponent(username)}`, isProfileResponse, { signal });
}
