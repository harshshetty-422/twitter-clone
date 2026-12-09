import { z } from "zod";
import type { ProfileResponse } from "@twitter-clone/shared";
import { onboardingSchema } from "@/lib/auth/onboarding";
import { isProfileResponse } from "@/lib/profile";
import type { createApiClient } from "@/lib/api-client";
import { ApiClientError } from "@/lib/api-client";

const whitespaceOnly = /^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u;
export const editProfileSchema = z.object({
  username: onboardingSchema.shape.username,
  displayName: onboardingSchema.shape.displayName,
  bio: z.string().refine((value) => value.isWellFormed() && !value.includes("\0") && Array.from(value).length <= 160, "Use at most 160 characters."),
}).strict();
export type EditValues = z.infer<typeof editProfileSchema>;
export type ProfilePatch = { username?: string; displayName?: string; bio?: string | null };
export const normalizeBio = (value: string | null) => value === null || whitespaceOnly.test(value) ? null : value;
export const profileValues = (profile: ProfileResponse): EditValues => ({ username: profile.username, displayName: profile.displayName, bio: profile.bio ?? "" });
export function changedProfileFields(profile: ProfileResponse, values: EditValues): ProfilePatch {
  const bio = normalizeBio(values.bio);
  return { ...(values.username !== profile.username ? { username: values.username } : {}), ...(values.displayName !== profile.displayName ? { displayName: values.displayName } : {}), ...(values.bio !== (profile.bio ?? "") && bio !== profile.bio ? { bio } : {}) };
}
export function updateProfile(api: ReturnType<typeof createApiClient>, viewerId: string, body: ProfilePatch) {
  return api.request("/api/profiles/me", (data): data is ProfileResponse => isProfileResponse(data) && data.id === viewerId, { method: "PATCH", body });
}
export function profileEditErrorState(error: unknown): "conflict" | "validation" | "auth" | "uncertain" {
  if (error instanceof ApiClientError && error.code === "CONFLICT") return "conflict";
  if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) return "auth";
  if (error instanceof ApiClientError && error.status === 400) return "validation";
  return "uncertain";
}
// A full navigation discards stale route/cache state before the server reloads the account.
export function reloadAccountHome() { window.location.assign("/"); }
