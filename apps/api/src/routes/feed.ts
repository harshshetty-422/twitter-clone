import { Router, type RequestHandler } from "express";
import { z } from "zod";
import type { ApiPaginated, Post } from "@twitter-clone/shared";
import { cursorSchema, decodeCursor, encodeCursor } from "../lib/cursor.js";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";
import { getLikeSummaries } from "../lib/likes.js";
import { getReplyCounts } from "../lib/reply-counts.js";
import { getPostImages } from "../lib/post-images.js";

const querySchema = z.object({ cursor: z.string().optional() }).strict();
const rowSchema = z.object({ id: z.string().uuid(), content: z.string(), created_at: cursorSchema.shape.createdAt,
  author_id: z.string().uuid(), author_username: z.string().regex(/^[a-z0-9_]{3,15}$(?![\s\S])/),
  author_display_name: z.string().min(1), author_avatar_url: z.string().nullable() });
const pageSize = 20;

export function createFeedRouter(auth: RequestHandler = requireAuth) {
  const router = Router();
  router.use((_request, response, next) => { response.set("Cache-Control", "private, no-store"); next(); });
  router.get("/", auth, requireOnboarding, async (request, response) => {
    const query = querySchema.safeParse(request.query);
    const cursor = query.success && query.data.cursor !== undefined ? decodeCursor(query.data.cursor) : undefined;
    if (!query.success || cursor === null) { sendApiError(response, "INVALID_REQUEST"); return; }
    const result = await request.auth!.supabase.rpc("home_feed", { p_created_at: cursor?.createdAt ?? null, p_id: cursor?.id ?? null });
    const rows = z.array(rowSchema).max(pageSize + 1).safeParse(result.data);
    if (result.error || !rows.success) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, pageSize);
    const ids = page.map((post) => post.id);
    const [likes, counts, images] = await Promise.all([getLikeSummaries(request.auth!.supabase, ids), getReplyCounts(request.auth!.supabase, ids), getPostImages(request.auth!.supabase, ids)]);
    if (!likes || !counts || !images) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const last = page[page.length - 1];
    const body: ApiPaginated<Post> = { data: { items: page.map((post) => ({ id: post.id, content: post.content, createdAt: post.created_at, ...likes.get(post.id)!, replyCount: counts.get(post.id)!, ...(images.has(post.id) ? { image: images.get(post.id)! } : {}),
      author: { id: post.author_id, username: post.author_username, displayName: post.author_display_name, avatarUrl: post.author_avatar_url } })),
      nextCursor: rows.data.length > pageSize && last ? encodeCursor({ createdAt: last.created_at, id: last.id }) : null } };
    response.json(body);
  });
  return router;
}
