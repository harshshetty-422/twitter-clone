import type { RequestHandler } from "express";
import { sendApiError } from "./errors.js";

type Entry = { count: number; resetAt: number; touchedAt: number };
export type RateLimit = { windowMs: number; max: number; maxEntries: number };

/** A deliberately bounded in-process limiter. It is a guardrail, not a distributed quota. */
export class RateLimitStore {
  #entries = new Map<string, Entry>();
  consume(key: string, limit: RateLimit, now = Date.now()) {
    for (const [entryKey, entry] of this.#entries) if (entry.resetAt <= now) this.#entries.delete(entryKey);
    // Do not evict active keys: churn must not erase an offender's bucket.
    if (!this.#entries.has(key) && this.#entries.size >= limit.maxEntries) return { allowed: false, retryAfterSeconds: 1 };
    const current = this.#entries.get(key);
    const entry = !current || current.resetAt <= now
      ? { count: 0, resetAt: now + limit.windowMs, touchedAt: now }
      : current;
    entry.count += 1; entry.touchedAt = now; this.#entries.delete(key); this.#entries.set(key, entry);
    return { allowed: entry.count <= limit.max, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
}

function numberSetting(value: string | undefined, fallback: number, minimum: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum ? parsed : fallback;
}

export function rateLimitConfig(env = process.env) {
  const rawHops = env.RATE_LIMIT_TRUST_PROXY_HOPS;
  const trustedProxyHops = rawHops === undefined ? 0 : Number(rawHops);
  const proxyValid = Number.isSafeInteger(trustedProxyHops) && trustedProxyHops >= 0 && trustedProxyHops <= 2;
  return {
    valid: proxyValid,
    // Defaulting to the direct socket address avoids trusting spoofable
    // forwarded headers. Deployments opt into a known proxy hop explicitly.
    sourceValid: proxyValid,
    trustedProxyHops: proxyValid ? trustedProxyHops : 0,
    maxEntries: numberSetting(env.RATE_LIMIT_MAX_ENTRIES, 10_000, 100),
    general: { windowMs: 60_000, max: numberSetting(env.RATE_LIMIT_GENERAL_PER_MINUTE, 240, 1) },
    mutation: { windowMs: 300_000, max: numberSetting(env.RATE_LIMIT_MUTATIONS_PER_5_MINUTES, 60, 1) },
    media: { windowMs: 600_000, max: numberSetting(env.RATE_LIMIT_MEDIA_PER_10_MINUTES, 12, 1) },
    socket: { windowMs: 300_000, max: numberSetting(env.RATE_LIMIT_SOCKET_CONNECTIONS_PER_5_MINUTES, 30, 1) },
  };
}

function validAddress(value: string) { return /^[a-fA-F0-9:.]+$/.test(value); }
export function sourceAddress(remoteAddress: string | undefined, forwardedFor: string | undefined, trustedProxyHops: number) {
  if (!trustedProxyHops || !forwardedFor) return remoteAddress && validAddress(remoteAddress) ? remoteAddress : "unknown";
  const addresses = forwardedFor.split(",").map((value) => value.trim()).filter(validAddress);
  // A configured proxy is allowed to provide the left-most client address.
  return addresses[0] ?? (remoteAddress && validAddress(remoteAddress) ? remoteAddress : "unknown");
}

const generalStore = new RateLimitStore();
const mutationStore = new RateLimitStore();
const mediaStore = new RateLimitStore();

function limited(store: RateLimitStore, bucket: keyof Pick<ReturnType<typeof rateLimitConfig>, "general" | "mutation" | "media">, key: (request: Parameters<RequestHandler>[0]) => string, requiresSourceConfiguration = false): RequestHandler {
  return (request, response, next) => {
    if (request.method === "OPTIONS") { next(); return; }
    const config = rateLimitConfig();
    if (!config.valid || (requiresSourceConfiguration && !config.sourceValid)) { sendApiError(response, "SERVICE_UNAVAILABLE"); return; }
    const result = store.consume(key(request), { ...config[bucket], maxEntries: config.maxEntries });
    if (!result.allowed) { response.set("Retry-After", String(result.retryAfterSeconds)); sendApiError(response, "RATE_LIMITED"); return; }
    next();
  };
}

export const limitApiTraffic = limited(generalStore, "general", (request) => `api:${sourceAddress(request.socket.remoteAddress, request.get("x-forwarded-for"), rateLimitConfig().trustedProxyHops)}`, true);
export const limitAuthenticatedMutation = limited(mutationStore, "mutation", (request) => `mutation:${request.auth?.userId ?? "missing"}`);
export const limitMediaUpload = limited(mediaStore, "media", (request) => `media:${request.auth?.userId ?? "missing"}`);
