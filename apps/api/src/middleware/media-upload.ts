import type { RequestHandler, Request } from "express";
import multer from "multer";
import { InvalidMediaError, MEDIA_BYTE_LIMITS, validateMediaImage, type MediaPurpose } from "../lib/media-image.js";
import { sendApiError } from "./errors.js";

// Shared across all purposes and middleware instances in this process.
let active = 0;
const MAX_ACTIVE = 2;
const users = new Map<string, { count: number; until: number }>();
const MAX_USERS = 10_000;
const storageSettlers = new WeakMap<Request, () => () => void>();
export type MediaOperation = { run<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> };

/** Mount after requireAuth and requireOnboarding. The permit lasts until the response closes. */
export function prepareMediaUpload(purpose: MediaPurpose, options: { timeoutMs?: number; rateWindowMs?: number; rateMax?: number } = {}): RequestHandler {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const rateWindowMs = options.rateWindowMs ?? 60_000;
  const rateMax = options.rateMax ?? 10;
  if (![timeoutMs, rateWindowMs, rateMax].every((n) => Number.isSafeInteger(n) && n > 0)) throw new Error("Invalid media limits");
  const storage: multer.StorageEngine = {
    _handleFile(req, file, callback) {
      const settle = storageSettlers.get(req)?.() ?? (() => {});
      let chunks: Buffer[] = []; let size = 0; let finished = false;
      const done = (error?: Error) => {
        if (finished) return; finished = true;
        req.removeListener("aborted", aborted); req.removeListener("close", closed);
        if (error) { chunks = []; try { callback(error); } finally { settle(); } return; }
        const buffer = Buffer.concat(chunks, size); chunks = []; try { callback(null, { buffer, size }); } finally { settle(); }
      };
      const aborted = () => done(new Error("Upload interrupted"));
      const closed = () => { if (!req.readableEnded) aborted(); };
      req.once("aborted", aborted); req.once("close", closed);
      file.stream.on("data", (chunk: Buffer) => { if (!finished) { chunks.push(chunk); size += chunk.length; } });
      file.stream.once("end", () => done()); file.stream.once("error", done);
    },
    _removeFile(_req, file, callback) { delete (file as Partial<Express.Multer.File>).buffer; callback(null); },
  };
  const parse = multer({ storage, limits: {
    fileSize: MEDIA_BYTE_LIMITS[purpose], files: 1, fields: 0, parts: 1,
  } }).single("file");

  return (request, response, next) => {
    // Defense in depth: never parse if the authentication middleware was omitted.
    if (!request.auth) { sendApiError(response, "UNAUTHORIZED"); return; }
    if (!request.auth.emailVerified) { sendApiError(response, "FORBIDDEN"); return; }
    if (!request.is("multipart/form-data")) { sendApiError(response, "INVALID_REQUEST"); return; }
    if (active >= MAX_ACTIVE) { sendApiError(response, "RATE_LIMITED"); return; }
    const now = Date.now();
    for (const [key, entry] of users) if (entry.until <= now) users.delete(key);
    const user = request.auth.userId;
    let entry = users.get(user);
    if (!entry) {
      if (users.size >= MAX_USERS) { sendApiError(response, "RATE_LIMITED"); return; }
      entry = { count: 0, until: now + rateWindowMs }; users.set(user, entry);
    }
    if (entry.count >= rateMax) { sendApiError(response, "RATE_LIMITED"); return; }
    entry.count++;
    active++;
    let released = false;
    let pending = 1; // Multer must complete its abort/cleanup callback first.
    let closed = false;
    const abort = new AbortController();
    const release = () => { if (!released) { released = true; active--; } };
    storageSettlers.set(request, () => { pending++; let settled = false; return () => { if (!settled) { settled = true; pending--; if (closed && !pending) release(); } }; });
    const close = () => { closed = true; clearTimeout(timer); abort.abort(); if (!pending) release(); };
    const timer = setTimeout(() => {
      if (!response.headersSent && !response.destroyed) sendApiError(response, "INVALID_REQUEST");
      request.destroy();
    }, timeoutMs);
    request.mediaOperation = { run: async <T>(work: (signal: AbortSignal) => Promise<T>) => {
      if (closed) throw new Error("Media operation closed");
      pending++;
      try { return await work(abort.signal); }
      finally { pending--; if (closed && !pending) release(); }
    } };
    response.once("finish", close);
    response.once("close", close);
    request.once("aborted", close);
    parse(request, response, (error: unknown) => {
      storageSettlers.delete(request); pending--; if (closed && !pending) release();
      clearTimeout(timer);
      if (closed) return;
      if (error) {
        sendApiError(response, error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? "PAYLOAD_TOO_LARGE" : "INVALID_REQUEST");
        return;
      }
      if (!request.file) { sendApiError(response, "VALIDATION_ERROR"); return; }
      void request.mediaOperation!.run(() => validateMediaImage(request.file!.buffer, purpose)).then((image) => {
        if (!closed) { request.mediaUpload = image; next(); }
      }).catch((failure: unknown) => {
        if (!closed) {
          if (failure instanceof InvalidMediaError) sendApiError(response, "VALIDATION_ERROR");
          else next(failure);
        }
      });
    });
  };
}
