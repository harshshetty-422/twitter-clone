import { createHash } from "node:crypto";
import sharp from "sharp";

export type MediaPurpose = "avatar" | "post";
export const MEDIA_BYTE_LIMITS = { avatar: 2_097_152, post: 5_242_880 } as const;
export const MEDIA_PIXEL_LIMIT = 16_000_000;
const MAX_AXIS = 4096;
const validated = new WeakSet<object>();
const payloads = new WeakMap<object, Buffer>();
declare const imageBrand: unique symbol;
export type ValidatedImage = { readonly [imageBrand]: true; readonly checksum: string; readonly format: string; readonly width: number; readonly height: number; readonly purpose: MediaPurpose };

export function validatedImageBytes(image: ValidatedImage): Buffer {
  if (!validated.has(image)) throw new InvalidMediaError();
  return Buffer.from(payloads.get(image)!);
}

export class InvalidMediaError extends Error {
  constructor() { super("Invalid image"); }
}

function rejectAnimatedPng(input: Buffer) {
  if (!input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return;
  let offset = 8;
  while (offset + 12 <= input.length) {
    const length = input.readUInt32BE(offset);
    if (length > input.length - offset - 12) throw new InvalidMediaError();
    const type = input.toString("ascii", offset + 4, offset + 8);
    if (type === "acTL") throw new InvalidMediaError();
    offset += length + 12;
    if (type === "IEND") return;
  }
  throw new InvalidMediaError();
}

/** Decode the entire image and re-encode without carrying source metadata. */
export async function validateMediaImage(input: Buffer, purpose: MediaPurpose) {
  if (!input.length || input.length > MEDIA_BYTE_LIMITS[purpose]) throw new InvalidMediaError();
  const checksum = createHash("sha256").update(input).digest("hex");
  try {
    rejectAnimatedPng(input);
    const options = { failOn: "warning" as const, limitInputPixels: MEDIA_PIXEL_LIMIT, animated: true };
    const metadata = await sharp(input, options).metadata();
    const { width, height, format, pages } = metadata;
    if (!width || !height || width > MAX_AXIS || height > MAX_AXIS || width * height > MEDIA_PIXEL_LIMIT ||
        (pages ?? 1) !== 1 || !format || !["jpeg", "png", "webp"].includes(format)) throw new InvalidMediaError();
    const pipeline = sharp(input, options).rotate();
    const output = await (format === "jpeg" ? pipeline.jpeg() : format === "png" ? pipeline.png() : pipeline.webp()).toBuffer();
    if (!output.length || output.length > MEDIA_BYTE_LIMITS[purpose]) throw new InvalidMediaError();
    const result = await sharp(output, { failOn: "warning", limitInputPixels: MEDIA_PIXEL_LIMIT }).metadata();
    if (result.format !== format || !result.width || !result.height || result.width > MAX_AXIS || result.height > MAX_AXIS || result.width * result.height > MEDIA_PIXEL_LIMIT || (result.pages ?? 1) !== 1) throw new InvalidMediaError();
    const image = Object.freeze({ checksum, format, width: result.width, height: result.height, purpose }) as ValidatedImage;
    validated.add(image); payloads.set(image, output);
    return image;
  } catch {
    throw new InvalidMediaError();
  }
}
