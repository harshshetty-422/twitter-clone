type Entry = { count: number; resetAt: number };

/**
 * Instance-local OAuth-start guard. Vercel may run multiple instances, so this
 * reduces accidental/low-volume abuse but is not a distributed security quota.
 */
export class OAuthRateLimitStore {
  #entries = new Map<string, Entry>();
  consume(source: string, now = Date.now()) {
    for (const [key, entry] of this.#entries) if (entry.resetAt <= now) this.#entries.delete(key);
    if (!this.#entries.has(source) && this.#entries.size >= 10_000) return { allowed: false, retryAfterSeconds: 1 };
    const entry = this.#entries.get(source) ?? { count: 0, resetAt: now + 10 * 60_000 };
    entry.count += 1; this.#entries.set(source, entry);
    return { allowed: entry.count <= 10, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
}

function validAddress(value: string) { return /^[a-fA-F0-9:.]+$/.test(value); }
export function oauthRequestSource(forwardedFor: string | null, env?: { VERCEL?: string }) {
  // Only Vercel's managed request path is permitted to supply this header.
  // Other runtimes collapse to one conservative local bucket rather than
  // accepting a client-controlled header.
  if ((env?.VERCEL ?? process.env["VERCEL"]) !== "1" || !forwardedFor) return "local";
  return forwardedFor.split(",").map((value) => value.trim()).find(validAddress) ?? "unknown";
}

export const oauthRateLimit = new OAuthRateLimitStore();
