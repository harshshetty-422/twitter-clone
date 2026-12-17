// Run against a separately started CAPTCHA-enabled production build on loopback.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js**", (route) => route.fulfill({
    contentType: "application/javascript",
    body: `window.turnstile={render:function(el,opts){el.dataset.testSitekey=opts.sitekey; return 'test-widget'},remove:function(){}};`,
  }));
  for (const route of ["/login", "/register", "/forgot-password"]) {
    await page.goto(`http://127.0.0.1:3177${route}`);
    await page.locator('[data-test-sitekey="1x00000000000000000000AA"]').waitFor({ state: "attached" });
    assert.equal(await page.locator('[data-test-sitekey]').count(), 1, `${route} widget count`);
    console.log(`${route}: bundled CAPTCHA initialized with mocked provider`);
  }
} finally { await browser.close(); }
