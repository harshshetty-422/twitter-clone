import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiError, ApiSuccess, ApiPaginated, Post, ProfileResponse } from "@twitter-clone/shared";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";

// Matches onboarding's exact lowercase ASCII username rule.
const usernameSchema = z.string().regex(/^[a-z0-9_]{3,15}$(?![\s\S])/);
const profileSchema = z.object({ id: z.string().uuid(), username: usernameSchema, display_name: z.string(), bio: z.string().nullable(), avatar_url: z.string().nullable() });
const cursorSchema = z.object({ createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/).refine((v) => Number.isFinite(Date.parse(v))), id: z.string().uuid() }).strict();
const postRowSchema = z.object({ id: z.string().uuid(), content: z.string(), created_at: cursorSchema.shape.createdAt });
const pageSize = 20;
function decodeCursor(value: unknown) {
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = Buffer.from(value, "base64url");
    if (decoded.toString("base64url") !== value) return null;
    const parsed = cursorSchema.safeParse(JSON.parse(decoded.toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}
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
  router.get("/:username/posts", auth, requireOnboarding, async (request, response) => {
    const username = usernameSchema.safeParse(request.params.username);
    const cursor = request.query.cursor === undefined ? undefined : decodeCursor(request.query.cursor);
    if (!username.success || cursor === null || Object.keys(request.query).some((key) => key !== "cursor")) { sendApiError(response, "INVALID_REQUEST"); return; }
    const supabase = request.auth!.supabase;
    const profile = await supabase.from("profiles").select("id, username, display_name, bio, avatar_url").eq("username", username.data).maybeSingle();
    if (profile.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!profile.data) { sendApiError(response, "NOT_FOUND"); return; }
    const author = profileSchema.safeParse(profile.data);
    if (!author.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    let query = supabase.from("posts").select("id, content, created_at").eq("user_id", author.data.id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(pageSize + 1);
    if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
    const result = await query;
    const rows = z.array(postRowSchema).safeParse(result.data);
    if (result.error || !rows.success || rows.data.length > pageSize + 1) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, pageSize);
    const last = page[page.length - 1];
    const body: ApiPaginated<Post> = { data: { items: page.map((post) => ({ id: post.id, content: post.content, createdAt: post.created_at,
      author: { id: author.data.id, username: author.data.username, displayName: author.data.display_name, avatarUrl: author.data.avatar_url } })),
      nextCursor: rows.data.length > pageSize && last ? Buffer.from(JSON.stringify({ createdAt: last.created_at, id: last.id })).toString("base64url") : null } };
    response.json(body);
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
