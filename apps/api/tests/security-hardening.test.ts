import assert from "node:assert/strict";
import test from "node:test";
import { redactLogUrl, redactLogValue } from "../src/lib/log-redaction.js";
import { RateLimitStore, rateLimitConfig, sourceAddress } from "../src/middleware/rate-limit.js";

test("rate limits are bounded, expire, preserve the API retry contract, and distrust forwarding by default", () => {
  const store = new RateLimitStore(); const limit = { windowMs: 1_000, max: 2, maxEntries: 2 };
  assert.equal(store.consume("one", limit, 100).allowed, true);
  assert.equal(store.consume("one", limit, 200).allowed, true);
  const blocked = store.consume("one", limit, 300);
  assert.equal(blocked.allowed, false); assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(store.consume("one", limit, 1_101).allowed, true);
  assert.equal(sourceAddress("10.0.0.2", "203.0.113.9", 0), "10.0.0.2");
  assert.equal(sourceAddress("10.0.0.2", "203.0.113.9", 1), "203.0.113.9");
  assert.equal(rateLimitConfig({ NODE_ENV: "production" }).sourceValid, true);
  assert.equal(rateLimitConfig({ NODE_ENV: "production", RATE_LIMIT_TRUST_PROXY_HOPS: "1" }).sourceValid, true);
});

test("operational log metadata and callback URLs redact credentials", () => {
  assert.deepEqual(redactLogValue({ password: "secret", nested: { access_token: "token", useful: "value" } }), { password: "[REDACTED]", nested: { access_token: "[REDACTED]", useful: "value" } });
  assert.match(redactLogUrl("https://app.example.test/auth/confirm?code=one&next=%2Fonboarding"), /code=%5BREDACTED%5D/);
});
