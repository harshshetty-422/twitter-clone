import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { deflateSync, inflateSync } from "node:zlib";
import { InvalidMediaError, MEDIA_BYTE_LIMITS, validateMediaImage, validatedImageBytes } from "../src/lib/media-image.js";

test("validates and re-encodes a single-frame PNG", async () => {
  const input = await sharp({ create: { width: 2, height: 3, channels: 3, background: "red" } }).png().toBuffer();
  const result = await validateMediaImage(input, "post");
  assert.equal(result.format, "png"); assert.equal(result.width, 2); assert.equal(result.height, 3);
  assert.match(result.checksum, /^[a-f0-9]{64}$/);
});

test("rejects invalid content, truncated images, and oversized bytes", async () => {
  const input = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
  for (const bytes of [Buffer.from("not an image"), input.subarray(0, 20), Buffer.alloc(MEDIA_BYTE_LIMITS.avatar + 1)]) {
    await assert.rejects(validateMediaImage(bytes, "avatar"), InvalidMediaError);
  }
});

test("rejects a dimension above the axis limit", async () => {
  const input = await sharp({ create: { width: 4097, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  await assert.rejects(validateMediaImage(input, "post"), InvalidMediaError);
});

test("JPEG PNG and WebP are decoded, stripped and retain original checksum", async () => {
  for (const format of ["jpeg", "png", "webp"] as const) {
    const input = await sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } }).toFormat(format).withMetadata().toBuffer();
    const output = await validateMediaImage(input, "post");
    assert.equal(output.format, format); assert.equal(output.checksum, createHash("sha256").update(input).digest("hex"));
    const meta = await sharp(validatedImageBytes(output)).metadata(); assert.equal(meta.exif, undefined); assert.equal(meta.icc, undefined);
  }
});

test("rejects an APNG animation control chunk", async () => {
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
  const chunk = Buffer.from([0,0,0,8,97,99,84,76,0,0,0,2,0,0,0,0,0,0,0,0]);
  await assert.rejects(validateMediaImage(Buffer.concat([png.subarray(0,33), chunk, png.subarray(33)]), "post"), InvalidMediaError);
});

test("rejects a structurally valid two-frame animated PNG", async () => {
  function chunk(type: string, data: Buffer) {
    const name = Buffer.from(type); let crc = 0xffffffff;
    for (const byte of Buffer.concat([name, data])) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4); sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, name, data, sum]);
  }
  const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const ihdr = Buffer.concat([u32(1), u32(1), Buffer.from([8, 6, 0, 0, 0])]);
  const control = (seq: number) => Buffer.concat([u32(seq), u32(1), u32(1), u32(0), u32(0), Buffer.from([0, 1, 0, 10, 0, 0])]);
  const frame1 = deflateSync(Buffer.from([0, 255, 0, 0, 255]));
  const frame2 = deflateSync(Buffer.from([0, 0, 0, 255, 255]));
  const apng = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", ihdr), chunk("acTL", Buffer.concat([u32(2), u32(0)])), chunk("fcTL", control(0)), chunk("IDAT", frame1), chunk("fcTL", control(1)), chunk("fdAT", Buffer.concat([u32(2), frame2])), chunk("IEND", Buffer.alloc(0))]);
  let pos = 8; const types: string[] = [];
  while (pos < apng.length) { const length = apng.readUInt32BE(pos); const type = apng.toString("ascii", pos + 4, pos + 8); const data = apng.subarray(pos + 8, pos + 8 + length); assert.deepEqual(apng.subarray(pos, pos + length + 12), chunk(type, data)); types.push(type); if (type === "IDAT") assert.deepEqual(inflateSync(data), Buffer.from([0,255,0,0,255])); if (type === "fdAT") { assert.equal(data.readUInt32BE(0), 2); assert.deepEqual(inflateSync(data.subarray(4)), Buffer.from([0,0,0,255,255])); } pos += length + 12; }
  assert.deepEqual(types, ["IHDR", "acTL", "fcTL", "IDAT", "fcTL", "fdAT", "IEND"]);
  const metadata = await sharp(apng).metadata(); assert.equal(metadata.format, "png"); assert.equal(metadata.width, 1);
  await assert.rejects(validateMediaImage(apng, "post"), InvalidMediaError);
});

test("rejects animated WebP", async () => {
  const frames = Buffer.concat([Buffer.alloc(12, 0), Buffer.alloc(12, 255)]);
  const input = await sharp(frames, { raw: { width: 2, height: 4, channels: 3, pageHeight: 2 } }).webp({ loop: 0, delay: 100 }).toBuffer();
  const meta = await sharp(input, { animated: true }).metadata(); assert.equal(meta.pages, 2);
  await assert.rejects(validateMediaImage(input, "post"), InvalidMediaError);
});

test("rejects sanitized output above the purpose limit", async (t) => {
  const input = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
  const original = sharp.prototype.toBuffer;
  sharp.prototype.toBuffer = (async () => Buffer.alloc(MEDIA_BYTE_LIMITS.avatar + 1)) as typeof original;
  t.after(() => { sharp.prototype.toBuffer = original; });
  await assert.rejects(validateMediaImage(input, "avatar"), InvalidMediaError);
});
