import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";
import { cursorSchema, decodeCursor, encodeCursor } from "../lib/cursor.js";

const uuid = z.string().uuid().transform((value) => value.toLowerCase());
const rowSchema = z.object({ id: uuid, post_id: uuid, user_id: uuid, content: z.string(), created_at: cursorSchema.shape.createdAt });
const authorSchema = z.object({ id: uuid, username: z.string(), display_name: z.string(), avatar_url: z.string().nullable() });
const whitespaceOnly = /^[\u0009-\u000d\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*$/u;
const bodySchema = z.object({ content: z.string().refine((value) => !value.includes("\0") && Array.from(value).length <= 280 && !whitespaceOnly.test(value) && Array.from(value).every((point) => { const code = point.codePointAt(0)!; return code < 0xd800 || code > 0xdfff; })) }).strict();

export function createRepliesRouter(auth: RequestHandler = requireAuth) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
  router.get("/posts/:id/replies", auth, requireOnboarding, async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    const cursor = req.query.cursor === undefined ? undefined : decodeCursor(req.query.cursor);
    if (!id.success || cursor === null || Object.keys(req.query).some((key) => key !== "cursor")) { sendApiError(res, "INVALID_REQUEST"); return; }
    const db = req.auth!.supabase;
    const post = await db.from("posts").select("id").eq("id", id.data).maybeSingle();
    if (post.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    if (!post.data) { sendApiError(res, "NOT_FOUND"); return; }
    let query = db.from("replies").select("id, post_id, user_id, content, created_at").eq("post_id", id.data)
      .order("created_at", { ascending: true }).order("id", { ascending: true }).limit(21);
    if (cursor) query = query.or(`created_at.gt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.gt.${cursor.id})`);
    const result = await query;
    const rows = z.array(rowSchema).max(21).safeParse(result.data);
    if (result.error || !rows.success || rows.data.some((row) => row.post_id !== id.data)) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, 20); const ids = [...new Set(page.map((row) => row.user_id))];
    const profiles = ids.length ? await db.from("profiles").select("id, username, display_name, avatar_url").in("id", ids) : { data: [], error: null };
    const parsed = z.array(authorSchema).safeParse(profiles.data);
    if (profiles.error || !parsed.success) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const authors = new Map(parsed.data.map((author) => [author.id, author]));
    if (authors.size !== ids.length || ids.some((author) => !authors.has(author))) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const last = page.at(-1);
    res.json({ data: { items: page.map((row) => { const author = authors.get(row.user_id)!; return { id: row.id, postId: row.post_id, content: row.content, createdAt: row.created_at, author: { id: author.id, username: author.username, displayName: author.display_name, avatarUrl: author.avatar_url } }; }), nextCursor: rows.data.length > 20 && last ? encodeCursor({ createdAt: last.created_at, id: last.id }) : null } });
  });
  router.post("/posts/:id/replies", auth, requireOnboarding, async (req, res) => {
    const id = uuid.safeParse(req.params.id); const body = bodySchema.safeParse(req.body);
    const key = uuid.safeParse(req.get("idempotency-key"));
    const headers = req.rawHeaders.filter((value, index) => index % 2 === 0 && value.toLowerCase() === "idempotency-key").length;
    if (!id.success || Object.keys(req.query).length) { sendApiError(res, "INVALID_REQUEST"); return; }
    if (!req.is("application/json") || headers !== 1 || !key.success || !body.success) { sendApiError(res, "VALIDATION_ERROR"); return; }
    const { supabase: db, userId } = req.auth!;
    const post = await db.from("posts").select("id").eq("id", id.data).maybeSingle();
    if (post.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    if (!post.data) { sendApiError(res, "NOT_FOUND"); return; }
    const inserted = await db.from("replies").upsert({ user_id: userId, post_id: id.data, content: body.data.content, idempotency_key: key.data }, { onConflict: "user_id,idempotency_key", ignoreDuplicates: true }).select("id, post_id, user_id, content, created_at").maybeSingle();
    if (inserted.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const existing = inserted.data ? inserted : await db.from("replies").select("id, post_id, user_id, content, created_at").eq("user_id", userId).eq("idempotency_key", key.data).maybeSingle();
    const row = rowSchema.safeParse(existing.data);
    if (existing.error || !row.success || row.data.user_id !== userId) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    if (row.data.content !== body.data.content || row.data.post_id !== id.data) { sendApiError(res, "CONFLICT"); return; }
    const profile = await db.from("profiles").select("id, username, display_name, avatar_url").eq("id", userId).maybeSingle();
    const author = authorSchema.safeParse(profile.data);
    if (profile.error || !author.success || author.data.id !== userId) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    res.status(201).json({ data: { id: row.data.id, postId: row.data.post_id, content: row.data.content, createdAt: row.data.created_at, author: { id: author.data.id, username: author.data.username, displayName: author.data.display_name, avatarUrl: author.data.avatar_url } } });
  });
  router.delete("/replies/:id", auth, requireOnboarding, async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    if (!id.success || Object.keys(req.query).length) { sendApiError(res, "INVALID_REQUEST"); return; }
    const { supabase: db, userId } = req.auth!;
    const result = await db.from("replies").delete().eq("id", id.data).eq("user_id", userId).select("id").maybeSingle();
    if (result.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    if (!result.data) { sendApiError(res, "NOT_FOUND"); return; }
    res.status(204).end();
  });
  return router;
}
