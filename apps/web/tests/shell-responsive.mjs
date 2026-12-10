// Run against a local Storybook server: node tests/shell-responsive.mjs
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 600, 712, 767, 768, 800, 820, 834, 1023, 1024, 1440]) {
    for (const theme of ["light", "dark"]) {
      for (const story of ["shell-application-shell--default", "shell-loading-states--shell"]) {
      const page = await browser.newPage({ viewport: { width, height: 1138 } });
      await page.goto(`http://localhost:6006/iframe.html?id=${story}&viewMode=story`, { waitUntil: "networkidle" });
      await page.evaluate((mode) => document.documentElement.classList.toggle("dark", mode === "dark"), theme);
      const measured = await page.evaluate((storyId) => {
        const loading = storyId === "shell-loading-states--shell";
        const root = loading ? document.querySelector('[role="status"][aria-label="Checking your session"]') : document.querySelector('[aria-label="Application sidebar"]')?.parentElement?.parentElement;
        const row = loading ? root?.querySelector(':scope > div[aria-hidden="true"]') : document.querySelector('[aria-label="Application sidebar"]')?.parentElement;
        const sidebar = row?.children[0]; const column = row?.children[1]; const rail = row?.children[2];
        const bottom = loading ? root?.lastElementChild : document.querySelector('[aria-label="Mobile navigation"]')?.parentElement;
        if (!row || !sidebar || !column || !rail || !bottom) throw new Error("Shell elements missing");
        const rowRect = row.getBoundingClientRect(); const columnRect = column.getBoundingClientRect(); const sidebarRect = sidebar.getBoundingClientRect();
        return { column: columnRect.width, left: columnRect.left, right: columnRect.right, rowRight: rowRect.right, sidebarWidth: sidebarRect.width, bottomWidth: bottom.getBoundingClientRect().width, dark: document.documentElement.classList.contains("dark"), mobile: getComputedStyle(bottom).display !== "none", sidebar: getComputedStyle(sidebar).display !== "none", rail: getComputedStyle(rail).display !== "none", documentWidth: document.documentElement.scrollWidth, viewport: innerWidth };
      }, story);
      const expected = width < 768 ? width : width < 1024 ? width - measured.sidebarWidth : 600;
      const tabletFillsRow = width < 768 || width >= 1024 || (Math.abs(measured.right - measured.rowRight) <= 1 && measured.sidebarWidth === 80);
      if (Math.abs(measured.column - expected) > 1 || !tabletFillsRow || measured.dark !== (theme === "dark") || measured.documentWidth > measured.viewport || measured.mobile !== (width < 768) || measured.sidebar !== (width >= 768) || measured.rail !== (width >= 1024) || (width < 768 && (Math.abs(measured.left) > 1 || Math.abs(measured.bottomWidth - width) > 1))) throw new Error(`${story} ${width} ${theme}: ${JSON.stringify(measured)}`);
      console.log(`PASS ${story} ${width}px ${theme}: column ${measured.column}px`);
      await page.close();
      }
    }
  }
} finally { await browser.close(); }
