import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { z } from "zod";
import { getFrontendOrigin } from "../config/cors.js";
import { getSupabaseConfig } from "../config/supabase.js";
import { createRequestSupabaseClient } from "./supabase.js";
import { RateLimitStore, rateLimitConfig, sourceAddress } from "../middleware/rate-limit.js";

export function createNotificationSockets(server: HttpServer, dependencies = { getConfig: getSupabaseConfig, createClient: createRequestSupabaseClient }) {
  const allowed = (origin: string | undefined) => Boolean(origin && getFrontendOrigin() && origin === getFrontendOrigin());
  const io = new Server(server, { cors: { origin: (origin, callback) => callback(null, allowed(origin)) }, allowRequest: (req, callback) => callback(null, allowed(req.headers.origin)) });
  const pending = new Set<string>(); let flush: ReturnType<typeof setTimeout> | undefined;
  const connectionAttempts = new RateLimitStore();
  io.use(async (socket, next) => {
    try {
      const limitConfig = rateLimitConfig();
      if (!limitConfig.sourceValid) return next(new Error("Unauthorized"));
      const forwarded = socket.handshake.headers["x-forwarded-for"];
      const attempt = connectionAttempts.consume(sourceAddress(socket.handshake.address, typeof forwarded === "string" ? forwarded : undefined, limitConfig.trustedProxyHops), { ...limitConfig.socket, maxEntries: limitConfig.maxEntries });
      if (!attempt.allowed) return next(new Error("Unauthorized"));
      const token: unknown = socket.handshake.auth?.token;
      if (typeof token !== "string" || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return next(new Error("Unauthorized"));
      const config = dependencies.getConfig(); if (!config) return next(new Error("Unauthorized"));
      const db = dependencies.createClient(config, token); const { data, error } = await db.auth.getUser(token);
      const user = data.user; if (error || !user?.id || user.is_anonymous || !user.email || !user.email_confirmed_at || !z.string().uuid().safeParse(user.id).success) return next(new Error("Unauthorized"));
      const claims: unknown = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8"));
      const exp = z.object({ exp: z.number().int().positive() }).safeParse(claims);
      if (!exp.success || exp.data.exp * 1000 <= Date.now()) return next(new Error("Unauthorized"));
      const profile = await db.from("profiles").select("id").eq("id", user.id).maybeSingle();
      if (profile.error || profile.data?.id !== user.id || exp.data.exp * 1000 <= Date.now()) return next(new Error("Unauthorized"));
      socket.data.userId = user.id.toLowerCase(); socket.data.expiresAt = exp.data.exp * 1000;
      next();
    } catch { next(new Error("Unauthorized")); }
  });
  io.on("connection", (socket) => {
    const id = socket.data.userId as string; const expiresAt = socket.data.expiresAt as number;
    let expiry: ReturnType<typeof setTimeout>;
    const scheduleExpiry = () => { const remaining = expiresAt - Date.now(); if (remaining <= 0) { socket.disconnect(true); return; } expiry = setTimeout(scheduleExpiry, Math.min(remaining, 2_147_483_647)); };
    scheduleExpiry();
    void Promise.resolve(socket.join(`user:${id}`)).then(() => { if (socket.connected && Date.now() < expiresAt) socket.emit("notifications:changed"); });
    socket.on("disconnect", () => clearTimeout(expiry));
  });
  return {
    changed: (id: string) => {
      // Bound memory under floods; a global resync is safe because payloads are empty.
      if (pending.size >= 1000 && !pending.has(id)) { pending.clear(); io.emit("notifications:changed"); return; }
      pending.add(id);
      flush ??= setTimeout(() => { flush = undefined; for (const recipient of pending) io.to(`user:${recipient}`).emit("notifications:changed"); pending.clear(); }, 50);
    },
    recovered: () => io.emit("notifications:changed"),
    stop: () => { if (flush) clearTimeout(flush); pending.clear(); return new Promise<void>((resolve) => io.close(() => resolve())); },
  };
}
