export type ImagePurpose = "avatar" | "post";
const limits = { avatar: 2_097_152, post: 5_242_880 };
const MAX_SOURCE_PIXELS = 40_000_000;
const MAX_SOURCE_AXIS = 10_000;

export class ImagePreparationError extends Error {}
function invalid(): never { throw new ImagePreparationError("This image could not be read. Choose a valid JPEG, PNG or WebP image."); }
function animated(): never { throw new ImagePreparationError("Animated images are not supported. Choose a still image."); }

/** Inspect encoded headers before decoding, bounding memory and rejecting animation. */
export function inspectImage(bytes: Uint8Array, mime: string): { width: number; height: number } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (start: number, n: number) => String.fromCharCode(...bytes.subarray(start, start + n));
  let width = 0, height = 0;
  if (mime === "image/png" && bytes.length >= 33 && bytes.slice(0, 8).every((x, i) => x === [137,80,78,71,13,10,26,10][i])) {
    if (text(12, 4) !== "IHDR") invalid(); width = v.getUint32(16); height = v.getUint32(20);
    let offset = 8, ended = false;
    while (offset + 12 <= bytes.length) { const n = v.getUint32(offset); if (n > bytes.length - offset - 12) invalid(); const tag = text(offset + 4, 4); if (tag === "acTL") animated(); offset += n + 12; if (tag === "IEND") { ended = true; break; } }
    if (!ended) invalid();
  } else if (mime === "image/webp" && bytes.length >= 20 && text(0,4) === "RIFF" && text(8,4) === "WEBP") {
    if (v.getUint32(4, true) + 8 !== bytes.length) invalid();
    let offset = 12;
    while (offset + 8 <= bytes.length) { const tag = text(offset,4), n = v.getUint32(offset+4,true), p = offset+8; if (n > bytes.length-p) invalid();
      if (tag === "ANIM" || tag === "ANMF" || (tag === "VP8X" && n >= 10 && (bytes[p]! & 2))) animated();
      if (tag === "VP8X" && n >= 10) { width = 1 + bytes[p+4]! + (bytes[p+5]! << 8) + (bytes[p+6]! << 16); height = 1 + bytes[p+7]! + (bytes[p+8]! << 8) + (bytes[p+9]! << 16); }
      if (tag === "VP8 " && n >= 10 && bytes[p+3] === 0x9d && bytes[p+4] === 1 && bytes[p+5] === 0x2a) { width = v.getUint16(p+6,true) & 0x3fff; height = v.getUint16(p+8,true) & 0x3fff; }
      if (tag === "VP8L" && n >= 5 && bytes[p] === 0x2f) { const bits = v.getUint32(p+1,true); width = (bits & 0x3fff)+1; height = ((bits >>> 14)&0x3fff)+1; }
      offset = p+n+(n%2); if (offset > bytes.length) invalid();
    }
  } else if (mime === "image/jpeg" && bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216) {
    let i = 2;
    while (i + 4 <= bytes.length) { if (bytes[i++] !== 255) invalid(); while (bytes[i] === 255) i++; const marker = bytes[i++]!; if (marker === 0xda || marker === 0xd9) break; if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue; if (i+2 > bytes.length) invalid(); const n = v.getUint16(i); if (n < 2 || i+n > bytes.length) invalid(); if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) { if (n < 8) invalid(); height = v.getUint16(i+3); width = v.getUint16(i+5); break; } i += n; }
  } else invalid();
  if (!width || !height) invalid();
  if (width > MAX_SOURCE_AXIS || height > MAX_SOURCE_AXIS || width * height > MAX_SOURCE_PIXELS) throw new ImagePreparationError("Image dimensions are too large to prepare safely. Choose a smaller image.");
  return { width, height };
}
export function targetImageSize(width: number, height: number) {
  const scale = Math.min(1, 4096 / width, 4096 / height, Math.sqrt(16_000_000 / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}
export async function prepareImage(file: File, purpose: ImagePurpose): Promise<File> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new ImagePreparationError("Choose a JPEG, PNG or WebP image.");
  if (!file.size || file.size > limits[purpose]) throw new ImagePreparationError(`Choose an image up to ${purpose === "avatar" ? 2 : 5} MiB.`);
  const dimensions = inspectImage(new Uint8Array(await file.arrayBuffer()), file.type);
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = targetImageSize(bitmap.width, bitmap.height);
    if (bitmap.width !== dimensions.width && bitmap.width !== dimensions.height) invalid();
    if (width === bitmap.width && height === bitmap.height) return file;
    const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d"); if (!ctx) invalid(); ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, 0.9));
    canvas.width = 0; canvas.height = 0;
    if (!blob || blob.type !== file.type || !blob.size) throw new ImagePreparationError("This browser could not prepare the image. Try another image.");
    if (blob.size > limits[purpose]) throw new ImagePreparationError(`The resized image exceeds ${purpose === "avatar" ? 2 : 5} MiB. Choose a smaller image.`);
    return new File([blob], file.name, { type: file.type, lastModified: file.lastModified });
  } catch (error) { if (error instanceof ImagePreparationError) throw error; throw new ImagePreparationError("This image could not be decoded. Choose another image."); }
  finally { bitmap?.close(); }
}
