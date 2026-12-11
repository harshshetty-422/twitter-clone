
import { v2 as cloudinary } from "cloudinary";
import { getCloudinaryConfig } from "../config/cloudinary.js";
import { validatedImageBytes, type ValidatedImage } from "./media-image.js";
import { randomUUID } from "node:crypto";
const PROVIDER_TIMEOUT_MS = 60_000;
const idPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

function validPublicId(id: string, environment: string, purpose = "(?:avatar|post)") {
  return new RegExp(`^twitter-clone/${environment}/${purpose}/${idPattern}$`).test(id);
}

export function getCloudinaryClient() {
  const config = getCloudinaryConfig();

  if (!config) {
    throw new Error("Cloudinary configuration is missing or invalid");
  }

  cloudinary.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  });

  return cloudinary;
}

export function createMediaPublicId(purpose: "avatar" | "post", ownerId: string): string {
  const config = getCloudinaryConfig();
  if (!config) throw new Error("Cloudinary configuration is missing or invalid");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ownerId)) throw new Error("Invalid media owner");
  return `twitter-clone/${config.environment}/${purpose}/${ownerId}/${randomUUID()}`;
}

export async function uploadMediaImage(image: ValidatedImage, publicId: string) {
  const bytes = validatedImageBytes(image);
  const config = getCloudinaryConfig();
  if (!config) throw new Error("Cloudinary configuration is missing or invalid");
  if (!validPublicId(publicId, config.environment, image.purpose)) throw new Error("Invalid media identifier");
  const client = getCloudinaryClient();

  try {
  const result = await client.uploader.upload(
    `data:image/${image.format};base64,${bytes.toString("base64")}`,
    {
      public_id: publicId,
      resource_type: "image",
      overwrite: false,
      timeout: PROVIDER_TIMEOUT_MS,
    },
  );

  const url = new URL(result.secure_url);
  const providerFormat = image.format === "jpeg" ? "jpg" : image.format;
  if (result.existing === true || result.public_id !== publicId || typeof result.asset_id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(result.asset_id) ||
      !Number.isSafeInteger(result.version) || result.version <= 0 || result.resource_type !== "image" ||
      result.format !== providerFormat || result.width !== image.width || result.height !== image.height ||
      !Number.isSafeInteger(result.bytes) || result.bytes <= 0 || url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" ||
      url.username || url.password || url.search || url.hash || url.pathname !== `/${config.cloudName}/image/upload/v${result.version}/${publicId}.${providerFormat}`) throw new Error("Invalid provider response");
  return {
    publicId: result.public_id,
    assetId: result.asset_id,
    secureUrl: result.secure_url,
    checksum: image.checksum,
    format: image.format,
    width: image.width,
    height: image.height,
    bytes: result.bytes,
  };
  } catch { throw new Error("Cloudinary image upload failed"); }
}

export async function deleteMediaImage(publicId: string) {
  const config = getCloudinaryConfig();
  if (!config || !validPublicId(publicId, config.environment)) throw new Error("Invalid media identifier");
  const client = getCloudinaryClient();

  try {
  const options = {
    resource_type: "image",
    invalidate: true,
    timeout: PROVIDER_TIMEOUT_MS,
  } as const;
  const result = await client.uploader.destroy(publicId, options);

  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error("Cloudinary image deletion failed");
  }
  } catch { throw new Error("Cloudinary image deletion failed"); }
}
