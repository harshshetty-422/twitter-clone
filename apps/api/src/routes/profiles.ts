import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiError, ApiSuccess, ApiPaginated, Post, ProfileResponse, SocialListItem } from "@twitter-clone/shared";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";
import { cursorSchema, decodeCursor } from "../lib/cursor.js";
import { getLikeSummaries } from "../lib/likes.js";
import { getReplyCounts } from "../lib/reply-counts.js";

// Matches onboarding's exact lowercase ASCII username rule.
const usernameSchema = z.string().regex(/^[a-z0-9_]{3,15}$(?![\s\S])/);
const profileSchema = z.object({ id: z.string().uuid(), username: usernameSchema, display_name: z.string(), bio: z.string().nullable(), avatar_url: z.string().nullable() });
const postRowSchema = z.object({ id: z.string().uuid(), content: z.string(), created_at: cursorSchema.shape.createdAt, image_url: z.string().url().nullable().optional(), image_alt_text: z.string().nullable().optional() });
const socialProfileSchema = z.object({ id: z.string().uuid(), username: usernameSchema, display_name: z.string(), avatar_url: z.string().nullable() });
const followRowSchema = z.object({ follower_id: z.string().uuid(), following_id: z.string().uuid(), created_at: cursorSchema.shape.createdAt });
const followPairSchema = z.object({ follower_id: z.string().uuid(), following_id: z.string().uuid() });
const pageSize = 20;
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

export async function sendProfile(response: Response, supabase: SupabaseClient, data: unknown, viewerId: string, afterUpdate = false) {
  const unavailable = () => {
    if (!afterUpdate) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const body: ApiError = { error: { code: "SERVICE_UNAVAILABLE", message: "The update may have succeeded, but the profile could not be refreshed." } };
    response.status(503).json(body);
  };
  const profile = profileSchema.safeParse(data);
  if (!profile.success) { unavailable(); return; }
  const [followers, following, relationship] = await Promise.all([
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profile.data.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("follower_id", profile.data.id),
    viewerId === profile.data.id ? Promise.resolve({ data: null, error: null }) : supabase.from("follows").select("follower_id").eq("follower_id", viewerId).eq("following_id", profile.data.id).maybeSingle(),
  ]);
  const relationshipRow = z.object({ follower_id: z.string() }).strict().nullable().safeParse(relationship.data);
  if (followers.error || following.error || relationship.error || !relationshipRow.success || (relationshipRow.data !== null && relationshipRow.data.follower_id !== viewerId) || !Number.isSafeInteger(followers.count) || !Number.isSafeInteger(following.count) || followers.count! < 0 || following.count! < 0) { unavailable(); return; }
  const body: ApiSuccess<ProfileResponse> = { data: {
    id: profile.data.id, username: profile.data.username, displayName: profile.data.display_name,
    bio: profile.data.bio, avatarUrl: profile.data.avatar_url,
    followerCount: followers.count!, followingCount: following.count!,
    isFollowing: relationshipRow.data !== null,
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
    await sendProfile(response, supabase, data, userId, true);
  });
  router.all("/:username/follow", auth, requireOnboarding, async (request, response) => {
    if (request.method !== "PUT" && request.method !== "DELETE") { sendApiError(response, "NOT_FOUND"); return; }
    const username = usernameSchema.safeParse(request.params.username);
    if (!username.success || Object.keys(request.query).length) { sendApiError(response, "INVALID_REQUEST"); return; }
    if (request.body !== undefined && !z.object({}).strict().safeParse(request.body).success) { sendApiError(response, "VALIDATION_ERROR"); return; }
    const { userId, supabase } = request.auth!;
    const target = await supabase.from("profiles").select("id, username, display_name, bio, avatar_url").eq("username", username.data).maybeSingle();
    if (target.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!target.data) { sendApiError(response, "NOT_FOUND"); return; }
    const profile = profileSchema.safeParse(target.data);
    if (!profile.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (profile.data.id === userId) { sendApiError(response, "VALIDATION_ERROR"); return; }
    const result = request.method === "PUT"
      ? await supabase.from("follows").upsert({ follower_id: userId, following_id: profile.data.id }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
      : await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", profile.data.id);
    if (result.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    await sendProfile(response, supabase, profile.data, userId, true);
  });
  router.get(["/:username/followers", "/:username/following"], auth, requireOnboarding, async (request, response) => {
    const username = usernameSchema.safeParse(request.params.username);
    const cursor = request.query.cursor === undefined ? undefined : decodeCursor(request.query.cursor);
    if (!username.success || cursor === null || Object.keys(request.query).some((key) => key !== "cursor")) { sendApiError(response, "INVALID_REQUEST"); return; }
    const { userId, supabase } = request.auth!;
    const target = await supabase.from("profiles").select("id").eq("username", username.data).maybeSingle();
    if (target.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!target.data) { sendApiError(response, "NOT_FOUND"); return; }
    const targetId = z.object({ id: z.string().uuid() }).safeParse(target.data);
    if (!targetId.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const followers = request.path.endsWith("/followers");
    const fixedColumn = followers ? "following_id" : "follower_id";
    const relatedColumn = followers ? "follower_id" : "following_id";
    let query = supabase.from("follows").select("follower_id, following_id, created_at").eq(fixedColumn, targetId.data.id)
      .order("created_at", { ascending: false }).order(relatedColumn, { ascending: false }).limit(pageSize + 1);
    if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},${relatedColumn}.lt.${cursor.id})`);
    const result = await query;
    const rows = z.array(followRowSchema).safeParse(result.data);
    if (result.error || !rows.success || rows.data.length > pageSize + 1 || rows.data.some((row) => row[fixedColumn] !== targetId.data.id)) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, pageSize);
    const ids = page.map((row) => row[relatedColumn]);
    if (ids.length === 0) { response.json({ data: { items: [], nextCursor: null } } satisfies ApiPaginated<SocialListItem>); return; }
    const [profiles, outgoing, incoming] = await Promise.all([
      supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", ids),
      supabase.from("follows").select("follower_id, following_id").eq("follower_id", userId).in("following_id", ids),
      supabase.from("follows").select("follower_id, following_id").eq("following_id", userId).in("follower_id", ids),
    ]);
    const people = z.array(socialProfileSchema).safeParse(profiles.data);
    const outgoingRows = z.array(followPairSchema).safeParse(outgoing.data);
    const incomingRows = z.array(followPairSchema).safeParse(incoming.data);
    if (profiles.error || outgoing.error || incoming.error || !people.success || !outgoingRows.success || !incomingRows.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const byId = new Map(people.data.map((person) => [person.id, person]));
    if (byId.size !== ids.length || ids.some((id) => !byId.has(id))) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const followingIds = new Set(outgoingRows.data.filter((row) => row.follower_id === userId).map((row) => row.following_id));
    const followerIds = new Set(incomingRows.data.filter((row) => row.following_id === userId).map((row) => row.follower_id));
    const last = page[page.length - 1];
    const body: ApiPaginated<SocialListItem> = { data: { items: ids.map((id) => {
      const person = byId.get(id)!;
      return { id, username: person.username, displayName: person.display_name, avatarUrl: person.avatar_url, isFollowing: followingIds.has(id), followsYou: followerIds.has(id) };
    }), nextCursor: rows.data.length > pageSize && last ? Buffer.from(JSON.stringify({ createdAt: last.created_at, id: last[relatedColumn] })).toString("base64url") : null } };
    response.json(body);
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
    let query = supabase.from("posts").select("id, content, created_at, image_url, image_alt_text").eq("user_id", author.data.id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(pageSize + 1);
    if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
    const result = await query;
    const rows = z.array(postRowSchema).safeParse(result.data);
    if (result.error || !rows.success || rows.data.length > pageSize + 1) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, pageSize);
    const last = page[page.length - 1];
    const ids = page.map((post) => post.id);
    const [likes, counts] = await Promise.all([getLikeSummaries(supabase, ids), getReplyCounts(supabase, ids)]);
    if (!likes || !counts) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const body: ApiPaginated<Post> = { data: { items: page.map((post) => ({ id: post.id, content: post.content, createdAt: post.created_at, ...likes.get(post.id)!, replyCount: counts.get(post.id)!, ...(post.image_url ? { image: { url: post.image_url, altText: post.image_alt_text ?? null } } : {}),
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
    await sendProfile(response, supabase, data, request.auth!.userId);
  });
  return router;
}
