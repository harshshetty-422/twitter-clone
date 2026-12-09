import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiError, ApiSuccess, ProfileResponse } from "@twitter-clone/shared";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";

// Matches onboarding's exact lowercase ASCII username rule.
const usernameSchema = z.string().regex(/^[a-z0-9_]{3,15}$(?![\s\S])/);
const profileSchema = z.object({ id: z.string().uuid(), username: usernameSchema, display_name: z.string(), bio: z.string().nullable(), avatar_url: z.string().nullable() });
const whitespaceOnly = /^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u;
const validText = (value: string, max: number) => {
  const points = Array.from(value);
  return !value.includes("\0") && points.length <= max && points.every((point) => {
    const code = point.codePointAt(0)!;
    return code < 0xd800 || code > 0xdfff;
  });
};
const updateSchema = z.object({
  username: usernameSchema.optional(),
  displayName: z.string().refine((value) => validText(value, 50) && !whitespaceOnly.test(value)).optional(),
  bio: z.string().refine((value) => validText(value, 160)).nullable().transform((value) => value !== null && whitespaceOnly.test(value) ? null : value).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

async function sendProfile(response: Response, supabase: SupabaseClient, data: unknown, afterUpdate = false) {
  const unavailable = () => {
    if (!afterUpdate) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const body: ApiError = { error: { code: "SERVICE_UNAVAILABLE", message: "The update may have succeeded, but the profile could not be refreshed." } };
    response.status(503).json(body);
  };
  const profile = profileSchema.safeParse(data);
  if (!profile.success) { unavailable(); return; }
  const [followers, following] = await Promise.all([
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profile.data.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("follower_id", profile.data.id),
  ]);
  if (followers.error || following.error || !Number.isSafeInteger(followers.count) || !Number.isSafeInteger(following.count) || followers.count! < 0 || following.count! < 0) { unavailable(); return; }
  const body: ApiSuccess<ProfileResponse> = { data: {
    id: profile.data.id, username: profile.data.username, displayName: profile.data.display_name,
    bio: profile.data.bio, avatarUrl: profile.data.avatar_url,
    followerCount: followers.count!, followingCount: following.count!,
  } };
  response.json(body);
}

export function createProfilesRouter(auth: RequestHandler = requireAuth) {
  const router = Router();
  router.use((_request, response, next) => { response.set("Cache-Control", "private, no-store"); next(); });
  router.patch("/me", auth, requireOnboarding, async (request, response) => {
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) { sendApiError(response, "VALIDATION_ERROR"); return; }
    const { userId, supabase } = request.auth!;
    const values = {
      ...(parsed.data.username !== undefined ? { username: parsed.data.username } : {}),
      ...(parsed.data.displayName !== undefined ? { display_name: parsed.data.displayName } : {}),
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
    };
    const { data, error } = await supabase.from("profiles").update(values).eq("id", userId)
      .select("id, username, display_name, bio, avatar_url").maybeSingle();
    if (error?.code === "23505") { sendApiError(response, "CONFLICT"); return; }
    if (error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!data) { sendApiError(response, "NOT_FOUND"); return; }
    await sendProfile(response, supabase, data, true);
  });
  router.get("/:username", auth, requireOnboarding, async (request, response) => {
    const username = usernameSchema.safeParse(request.params.username);
    if (!username.success) { sendApiError(response, "INVALID_REQUEST"); return; }
    const supabase = request.auth!.supabase;
    const profileQuery = supabase.from("profiles")
      .select("id, username, display_name, bio, avatar_url")
      .eq("username", username.data).maybeSingle();
    const { data, error } = await profileQuery;
    if (error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!data) { sendApiError(response, "NOT_FOUND"); return; }
    await sendProfile(response, supabase, data);
  });
  return router;
}
