import { randomUUID } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { prepareMediaUpload } from "../middleware/media-upload.js";
import { sendApiError } from "../middleware/errors.js";
import { getMediaConnection } from "../lib/media-connection.js";
import { createMediaPublicId, uploadMediaImage } from "../lib/cloudinary.js";
import { sendProfile } from "./profiles.js";
import { limitMediaUpload } from "../middleware/rate-limit.js";

const keyValidator: RequestHandler = (req, res, next) => {
  const count = req.rawHeaders.filter((value, index) => index % 2 === 0 && value.toLowerCase() === "idempotency-key").length;
  if (count !== 1 || !z.string().uuid().safeParse(req.get("idempotency-key")).success || Object.keys(req.query).length) { sendApiError(res, "VALIDATION_ERROR"); return; }
  next();
};

export function createAvatarRouter(auth: RequestHandler = requireAuth, onboarding: RequestHandler = requireOnboarding, dependencies = { database: () => getMediaConnection().database, publicId: createMediaPublicId, upload: uploadMediaImage }) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
  router.post("/me/avatar", auth, onboarding, limitMediaUpload, keyValidator, prepareMediaUpload("avatar"), (req, res) => {
    const { userId, supabase } = req.auth!; const key = req.get("idempotency-key")!; const image = req.mediaUpload!;
    void req.mediaOperation!.run(async () => {
      const db = dependencies.database();
      const token = randomUUID(); const publicId = dependencies.publicId("avatar", userId);
      const started = performance.now();
      const intent = await db.createAvatarIntent({ ownerId: userId, purpose: "avatar", key, checksum: image.checksum, publicId, token });
      if (intent.operation_complete) {
        // The caller-scoped RPC below returns the original operation without
        // restoring an avatar that a later operation has already replaced.
      } else if (intent.state === "uploading") {
        if (!intent.owns_upload || performance.now() - started + 5_000 >= intent.lease_ms) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
        const upload = await dependencies.upload(image, publicId);
        if (!await db.complete(intent.asset_id, token, upload.secureUrl, upload.width, upload.height)) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
      } else if (intent.state !== "ready" && intent.state !== "attached") { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
      const changed = await supabase.rpc("set_media_avatar", { p_key: key, p_asset: intent.asset_id });
      if (changed.error) { sendApiError(res, changed.error.code === "23505" ? "CONFLICT" : "SERVICE_UNAVAILABLE"); return; }
      const profile = await supabase.from("profiles").select("id, username, display_name, bio, avatar_url").eq("id", userId).maybeSingle();
      if (profile.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
      await sendProfile(res, supabase, profile.data, userId, true);
    }).catch((error: unknown) => { if (!res.headersSent && !res.destroyed) sendApiError(res, typeof error === "object" && error !== null && "code" in error && error.code === "23505" ? "CONFLICT" : "SERVICE_UNAVAILABLE"); });
  });
  router.delete("/me/avatar", auth, onboarding, keyValidator, async (req, res) => {
    if (req.body !== undefined && !z.object({}).strict().safeParse(req.body).success) { sendApiError(res, "VALIDATION_ERROR"); return; }
    const { userId, supabase } = req.auth!;
    const changed = await supabase.rpc("set_media_avatar", { p_key: req.get("idempotency-key")!, p_asset: null });
    if (changed.error) { sendApiError(res, changed.error.code === "23505" ? "CONFLICT" : "SERVICE_UNAVAILABLE"); return; }
    const profile = await supabase.from("profiles").select("id, username, display_name, bio, avatar_url").eq("id", userId).maybeSingle();
    if (profile.error) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
    await sendProfile(res, supabase, profile.data, userId, true);
  });
  return router;
}
