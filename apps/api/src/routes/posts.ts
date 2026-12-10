import { Router, type RequestHandler } from "express";
import { z } from "zod";
import type { ApiSuccess, Post } from "@twitter-clone/shared";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";
import { getLikeSummaries } from "../lib/likes.js";
import { getReplyCounts } from "../lib/reply-counts.js";

const whitespaceOnly = /^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u;
const contentSchema = z.string().refine((value) => {
  const points = Array.from(value);
  return points.length <= 280 && !whitespaceOnly.test(value) && !value.includes("\0") &&
    points.every((point) => { const code = point.codePointAt(0)!; return code < 0xd800 || code > 0xdfff; });
});
const bodySchema = z.object({ content: contentSchema }).strict();
const rowSchema = z.object({ id: z.string().uuid(), user_id: z.string().uuid(), content: z.string(), created_at: z.string() });
const authorSchema = z.object({ id: z.string().uuid(), username: z.string(), display_name: z.string(), avatar_url: z.string().nullable() });

export function createPostsRouter(auth: RequestHandler = requireAuth) {
  const router = Router();
  router.use((_request, response, next) => { response.set("Cache-Control", "private, no-store"); next(); });
  router.post("/", auth, requireOnboarding, async (request, response) => {
    const headerCount = request.rawHeaders.filter((value, index) => index % 2 === 0 && value.toLowerCase() === "idempotency-key").length;
    const key = z.string().uuid().safeParse(request.get("idempotency-key"));
    const body = bodySchema.safeParse(request.body);
    if (!request.is("application/json") || headerCount !== 1 || !key.success || !body.success) { sendApiError(response, "VALIDATION_ERROR"); return; }
    const { userId, supabase } = request.auth!;
    const inserted = await supabase.from("posts").upsert(
      { user_id: userId, content: body.data.content, idempotency_key: key.data },
      { onConflict: "user_id,idempotency_key", ignoreDuplicates: true },
    ).select("id, user_id, content, created_at").maybeSingle();
    if (inserted.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    let row: unknown = inserted.data;
    if (!row) {
      const existing = await supabase.from("posts").select("id, user_id, content, created_at")
        .eq("user_id", userId).eq("idempotency_key", key.data).maybeSingle();
      if (existing.error || !existing.data) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
      row = existing.data;
    }
    const post = rowSchema.safeParse(row);
    if (!post.success || post.data.user_id !== userId) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (post.data.content !== body.data.content) { sendApiError(response, "CONFLICT"); return; }
    const result = await supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", userId).maybeSingle();
    const author = authorSchema.safeParse(result.data);
    if (result.error || !author.success || author.data.id !== userId) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const [likes, counts] = await Promise.all([getLikeSummaries(supabase, [post.data.id]), getReplyCounts(supabase, [post.data.id])]);
    if (!likes || !counts) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const payload: ApiSuccess<Post> = { data: { id: post.data.id, content: post.data.content, createdAt: post.data.created_at, ...likes.get(post.data.id)!, replyCount: counts.get(post.data.id)!,
      author: { id: author.data.id, username: author.data.username, displayName: author.data.display_name, avatarUrl: author.data.avatar_url } } };
    response.status(201).json(payload);
  });
  router.get("/:id", auth, requireOnboarding, async (request, response) => {
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success || Object.keys(request.query).length) { sendApiError(response, "INVALID_REQUEST"); return; }
    const supabase = request.auth!.supabase;
    const result = await supabase.from("posts").select("id, user_id, content, created_at").eq("id", id.data.toLowerCase()).maybeSingle();
    if (result.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!result.data) { sendApiError(response, "NOT_FOUND"); return; }
    const post = rowSchema.safeParse(result.data);
    if (!post.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const [profile, likes, counts] = await Promise.all([
      supabase.from("profiles").select("id, username, display_name, avatar_url").eq("id", post.data.user_id).maybeSingle(),
      getLikeSummaries(supabase, [post.data.id]), getReplyCounts(supabase, [post.data.id]),
    ]);
    const author = authorSchema.safeParse(profile.data);
    if (profile.error || !author.success || author.data.id !== post.data.user_id || !likes || !counts) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const payload: ApiSuccess<Post> = { data: { id: post.data.id, content: post.data.content, createdAt: post.data.created_at, ...likes.get(post.data.id)!, replyCount: counts.get(post.data.id)!, author: { id: author.data.id, username: author.data.username, displayName: author.data.display_name, avatarUrl: author.data.avatar_url } } };
    response.json(payload);
  });
  router.all("/:id/like", auth, requireOnboarding, async (request, response) => {
    if (!["GET", "PUT", "DELETE"].includes(request.method)) { sendApiError(response, "NOT_FOUND"); return; }
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success || Object.keys(request.query).length) { sendApiError(response, "INVALID_REQUEST"); return; }
    const postId = id.data.toLowerCase();
    if (request.body !== undefined && !z.object({}).strict().safeParse(request.body).success) { sendApiError(response, "VALIDATION_ERROR"); return; }
    const { supabase, userId } = request.auth!;
    const post = await supabase.from("posts").select("id").eq("id", postId).maybeSingle();
    if (post.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!post.data) { sendApiError(response, "NOT_FOUND"); return; }
    if (request.method !== "GET") {
      const changed = request.method === "PUT"
        ? await supabase.from("likes").upsert({ user_id: userId, post_id: postId }, { onConflict: "user_id,post_id", ignoreDuplicates: true })
        : await supabase.from("likes").delete().eq("user_id", userId).eq("post_id", postId);
      if (changed.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    }
    const likes = await getLikeSummaries(supabase, [postId]);
    if (!likes) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    response.json({ data: likes.get(postId)! });
  });
  router.delete("/:id", auth, requireOnboarding, async (request, response) => {
    const id = z.string().uuid().safeParse(request.params.id);
    if (!id.success) { sendApiError(response, "INVALID_REQUEST"); return; }
    const { userId, supabase } = request.auth!;
    const result = await supabase.from("posts").delete().eq("id", id.data).eq("user_id", userId).select("id").maybeSingle();
    if (result.error) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    if (!result.data) { sendApiError(response, "NOT_FOUND"); return; }
    response.status(204).end();
  });
  return router;
}
