// Run against local Storybook: node tests/mobile-drawer-responsive.mjs
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 600, 712, 767]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto("http://localhost:6006/iframe.html?id=shell-mobile-account-drawer--default&viewMode=story", { waitUntil: "networkidle" });
      await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
      const trigger = page.getByRole("button", { name: "Open account drawer for @alex" });
      await trigger.focus(); await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Account" }); await dialog.waitFor();
      await page.waitForFunction(() => { const el = document.querySelector('[role="dialog"]'); return el && Math.abs(el.getBoundingClientRect().x) < 1; });
      const rect = await dialog.boundingBox();
      if (!rect || Math.abs(rect.x) > 1 || rect.width > width || await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`Drawer overflow at ${width}px ${theme}`);
      await page.keyboard.press("Escape");
      if (!(await trigger.evaluate((element) => document.activeElement === element))) throw new Error(`Focus not restored at ${width}px ${theme}`);
      console.log(`PASS ${width}px ${theme}: drawer and focus`);
      await page.close();
    }
  }
} finally { await browser.close(); }
