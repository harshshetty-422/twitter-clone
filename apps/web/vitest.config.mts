import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
            storybookScript: "npm run storybook",
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            provider: playwright({}),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
        },
      },
      {
        extends: true,
        resolve: { alias: { "@": dirname, "next/link": path.join(dirname, "tests/link-mock.tsx") } },
        test: {
          name: "profile-integration",
          include: ["tests/auth-responsive.browser.test.tsx", "tests/profile-dialog.browser.test.tsx", "tests/posts.browser.test.tsx", "tests/post-detail.browser.test.tsx", "tests/social.browser.test.tsx", "tests/mobile-drawer.browser.test.tsx", "tests/home-feed.browser.test.tsx", "tests/notifications.browser.test.tsx", "tests/notification-socket.browser.test.tsx", "tests/notification-ui.browser.test.tsx", "tests/notification-isolation.browser.test.tsx"],
          browser: { enabled: true, provider: playwright({}), headless: true, instances: [{ browser: "chromium" }] },
        },
      },
    ],
  },
});
