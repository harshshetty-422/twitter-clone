import assert from "node:assert/strict";
import test from "node:test";
import { captchaPolicy, captchaToken } from "../lib/auth/captcha";

test("CAPTCHA is disabled locally, but production fails closed when its public configuration is incomplete", () => {
  assert.deepEqual(captchaPolicy({ NODE_ENV: "development" }), { enabled: false, valid: true });
  assert.deepEqual(captchaPolicy({ NODE_ENV: "production" }), { enabled: false, valid: false });
  assert.deepEqual(captchaPolicy({ NODE_ENV: "production", AUTH_CAPTCHA_REQUIRED: "true", NEXT_PUBLIC_AUTH_CAPTCHA_REQUIRED: "true", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" }), { enabled: true, valid: true });
  assert.equal(captchaToken("token"), "token"); assert.equal(captchaToken(""), null);
});
