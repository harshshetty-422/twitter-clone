// Run against local Storybook: node tests/compose-responsive.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 712, 767, 768, 1024, 1440]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto("http://localhost:6006/iframe.html?id=shell-application-shell--compose-layout&viewMode=story", { waitUntil: "networkidle" });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value === "dark"), theme);
    const buttons = page.getByRole("button", { name: "Compose post" });
    const visible = [];
    for (let i = 0; i < await buttons.count(); i++) if (await buttons.nth(i).isVisible()) visible.push(buttons.nth(i));
    if (visible.length !== 1 || await page.getByTestId("inline-composer").isVisible() !== (width >= 768)) throw new Error(`Wrong compose entry points at ${width} ${theme}`);
    if (width < 768) {
      const button = await visible[0].boundingBox(); const nav = await page.getByRole("navigation", { name: "Mobile navigation" }).boundingBox();
      if (!button || !nav || button.y + button.height > nav.y) throw new Error(`Compose overlaps navigation at ${width}`);
    }
    await visible[0].click(); const dialog = page.getByRole("dialog", { name: "Compose post" }); await dialog.waitFor();
    await page.waitForFunction(() => { const el = document.querySelector('[role="dialog"]'); return el && getComputedStyle(el).opacity === "1"; });
    const bounds = await dialog.boundingBox();
    if (!bounds || (width < 768 && (Math.abs(bounds.x) > 1 || Math.abs(bounds.y) > 1 || Math.abs(bounds.width - width) > 1 || Math.abs(bounds.height - 900) > 1)) || (width >= 768 && bounds.width > 600.5)) throw new Error(`Wrong dialog geometry at ${width} ${theme}: ${JSON.stringify(bounds)}`);
    await page.keyboard.press("Escape");
    if (!(await visible[0].evaluate((element) => document.activeElement === element))) throw new Error(`Focus was not restored at ${width}`);
    console.log(`PASS ${width}px ${theme}: compose entry and dialog`);
    await page.close();
  }
} finally { await browser.close(); }
