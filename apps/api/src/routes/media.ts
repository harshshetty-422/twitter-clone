import { randomUUID } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { requireOnboarding } from "../middleware/onboarding.js";
import { prepareMediaUpload } from "../middleware/media-upload.js";
import { sendApiError } from "../middleware/errors.js";
import { getMediaConnection } from "../lib/media-connection.js";
import { createMediaPublicId, uploadMediaImage } from "../lib/cloudinary.js";
import { limitMediaUpload } from "../middleware/rate-limit.js";

export function createMediaRouter(auth: RequestHandler = requireAuth, onboarding: RequestHandler = requireOnboarding, dependencies = { database: () => getMediaConnection().database, publicId: createMediaPublicId, upload: uploadMediaImage }) {
  const router = Router();
  router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
  router.post("/post-images", auth, onboarding, limitMediaUpload, (req, res, next) => {
    const count = req.rawHeaders.filter((name, index) => index % 2 === 0 && name.toLowerCase() === "idempotency-key").length;
    if (count !== 1 || !z.string().uuid().safeParse(req.get("idempotency-key")).success || Object.keys(req.query).length) { sendApiError(res, "VALIDATION_ERROR"); return; }
    next();
  }, prepareMediaUpload("post"), (req, res) => {
    const userId = req.auth!.userId; const image = req.mediaUpload!; const key = req.get("idempotency-key")!;
    void req.mediaOperation!.run(async () => {
      const db = dependencies.database(); const token = randomUUID();
      const publicId = dependencies.publicId("post", userId); const started = performance.now();
      const intent = await db.createPostImageIntent({ ownerId: userId, purpose: "post", key, checksum: image.checksum, publicId, token });
      if (intent.state === "uploading") {
        if (!intent.owns_upload || performance.now() - started + 5000 >= intent.lease_ms) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
        const upload = await dependencies.upload(image, publicId);
        if (!await db.complete(intent.asset_id, token, upload.secureUrl, upload.width, upload.height)) { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
      } else if (intent.state !== "ready" && intent.state !== "attached") { sendApiError(res, "SERVICE_UNAVAILABLE"); return; }
      if (!res.destroyed) res.status(201).json({ data: { id: intent.asset_id } });
    }).catch((error: unknown) => { if (!res.headersSent && !res.destroyed) sendApiError(res, typeof error === "object" && error !== null && "code" in error && error.code === "23505" ? "CONFLICT" : "SERVICE_UNAVAILABLE"); });
  });
  return router;
}
