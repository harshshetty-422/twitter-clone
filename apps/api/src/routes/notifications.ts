import { Router, type RequestHandler } from "express";
import { z } from "zod";
import type { ApiPaginated, Notification } from "@twitter-clone/shared";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { sendApiError } from "../middleware/errors.js";
import { cursorSchema, decodeCursor, encodeCursor } from "../lib/cursor.js";

const uuid = z.string().uuid();
const rowSchema = z.object({ id: uuid, recipient_id: uuid, actor_id: uuid, type: z.enum(["follow", "like", "reply"]), post_id: uuid.nullable(), reply_id: uuid.nullable(), is_read: z.boolean(), created_at: cursorSchema.shape.createdAt });
const actorSchema = z.object({ id: uuid, username: z.string(), display_name: z.string(), avatar_url: z.string().nullable() });
const empty = z.object({}).strict();

export function createNotificationsRouter(auth: RequestHandler = requireAuth) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
  router.use(auth, requireOnboarding);
  router.get("/unread-count", async (req, res) => {
    if (Object.keys(req.query).length) { sendApiError(res, "INVALID_REQUEST"); return; }
    const result = await req.auth!.supabase.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", req.auth!.userId).eq("is_read", false);
    if (result.error || !Number.isSafeInteger(result.count) || result.count! < 0) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    res.json({ data: { count: result.count } });
  });
  router.get("/", async (req, res) => {
    const filter = req.query.filter === undefined ? "all" : req.query.filter;
    const cursor = req.query.cursor === undefined ? undefined : decodeCursor(req.query.cursor);
    if ((filter !== "all" && filter !== "unread") || cursor === null || Object.keys(req.query).some((key) => key !== "filter" && key !== "cursor")) { sendApiError(res, "INVALID_REQUEST"); return; }
    const { supabase: db, userId } = req.auth!;
    let query = db.from("notifications").select("id, recipient_id, actor_id, type, post_id, reply_id, is_read, created_at").eq("recipient_id", userId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(21);
    if (filter === "unread") query = query.eq("is_read", false);
    if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
    const result = await query; const rows = z.array(rowSchema).max(21).safeParse(result.data);
    if (result.error || !rows.success || rows.data.some((row) => row.recipient_id !== userId)) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const page = rows.data.slice(0, 20); const ids = [...new Set(page.map((row) => row.actor_id))];
    const profiles = ids.length ? await db.from("profiles").select("id, username, display_name, avatar_url").in("id", ids) : { data: [], error: null };
    const actors = z.array(actorSchema).safeParse(profiles.data);
    if (profiles.error || !actors.success) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const map = new Map(actors.data.map((actor) => [actor.id, actor]));
    if (map.size !== ids.length || ids.some((id) => !map.has(id))) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    const last = page.at(-1);
    const body: ApiPaginated<Notification> = { data: { items: page.map((row) => { const actor = map.get(row.actor_id)!; return { id: row.id, type: row.type, postId: row.post_id, replyId: row.reply_id, isRead: row.is_read, createdAt: row.created_at, actor: { id: actor.id, username: actor.username, displayName: actor.display_name, avatarUrl: actor.avatar_url } }; }), nextCursor: rows.data.length > 20 && last ? encodeCursor({ createdAt: last.created_at, id: last.id }) : null } };
    res.json(body);
  });
  router.patch(["/read-all", "/:id/read"], async (req, res) => {
    const all = req.path === "/read-all"; const id = all ? undefined : uuid.safeParse(req.params.id);
    if (Object.keys(req.query).length || (id && !id.success) || (req.body !== undefined && !empty.safeParse(req.body).success)) { sendApiError(res, "INVALID_REQUEST"); return; }
    let query = req.auth!.supabase.from("notifications").update({ is_read: true }).eq("recipient_id", req.auth!.userId).eq("is_read", false);
    if (id?.success) query = query.eq("id", id.data);
    const result = await query;
    if (result.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    // A missing or foreign ID is indistinguishable from an already-read row.
    res.json({ data: { ok: true } });
  });
  return router;
}
