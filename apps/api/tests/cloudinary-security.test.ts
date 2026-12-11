import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import { createMediaPublicId, deleteMediaImage, uploadMediaImage } from "../src/lib/cloudinary.js";
import { validateMediaImage } from "../src/lib/media-image.js";

test("provider operations enforce scoped identifiers, timeout and validated results", async (t) => {
  const names = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "CLOUDINARY_ENVIRONMENT"] as const;
  const prior = names.map((name) => process.env[name]);
  names.forEach((name, i) => { process.env[name] = ["test-cloud", "test-key", "test-secret", "development"][i]!; });
  t.after(() => names.forEach((name, i) => { if (prior[i] === undefined) delete process.env[name]; else process.env[name] = prior[i]; }));
  const oldUpload = cloudinary.uploader.upload; const oldDestroy = cloudinary.uploader.destroy;
  t.after(() => { cloudinary.uploader.upload = oldUpload; cloudinary.uploader.destroy = oldDestroy; });
  const id = createMediaPublicId("post", "11111111-1111-4111-8111-111111111111");
  let destroys = 0;
  cloudinary.uploader.destroy = (async (_id: string, options: { timeout: number }) => { destroys++; assert.equal(options.timeout, 60_000); return { result: "not found" }; }) as typeof oldDestroy;
  await assert.rejects(deleteMediaImage(id.replace("development", "production")), /Invalid media identifier/);
  await assert.rejects(deleteMediaImage("other"), /Invalid media identifier/); assert.equal(destroys, 0);
  await deleteMediaImage(id); await deleteMediaImage(id); assert.equal(destroys, 2);
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
  const image = await validateMediaImage(png, "post");
  const valid = { public_id: id, asset_id: "asset", version: 1, resource_type: "image", format: "png", width: 2, height: 2, bytes: 10, secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1/${id}.png` };
  let reply: object = valid;
  cloudinary.uploader.upload = (async (_data: unknown, options: { timeout: number }) => { assert.equal(options.timeout, 60_000); return reply; }) as typeof oldUpload;
  assert.equal((await uploadMediaImage(image, id)).publicId, id);
  for (const malformed of [{ ...valid, existing: true }, { ...valid, public_id: "other" }, { ...valid, asset_id: "" }, { ...valid, version: 0 }, { ...valid, secure_url: "https://attacker.test/a" }, { ...valid, width: 999 }]) {
    reply = malformed; await assert.rejects(uploadMediaImage(image, id), /^Error: Cloudinary image upload failed$/);
  }
  cloudinary.uploader.upload = (async () => { throw new Error("secret-provider-detail"); }) as typeof oldUpload;
  await assert.rejects(uploadMediaImage(image, id), /^Error: Cloudinary image upload failed$/);
});
