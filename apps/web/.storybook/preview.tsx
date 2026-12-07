import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { definePreview } from "@storybook/nextjs-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import addonThemes, { withThemeByClassName } from "@storybook/addon-themes";
import "../app/globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const rootFontClasses = [geistSans.variable, geistMono.variable]
  .flatMap((value) => value.split(/\s+/))
  .filter(Boolean);

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

let activeFontMounts = 0;
const addedRootFontClasses = new Set<string>();

function StorybookRootTypography({ children }: { children: ReactNode }) {
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;

    if (activeFontMounts === 0) {
      for (const cls of rootFontClasses) {
        if (!root.classList.contains(cls)) {
          root.classList.add(cls);
          addedRootFontClasses.add(cls);
        }
      }
    }
    activeFontMounts += 1;

    return () => {
      activeFontMounts = Math.max(0, activeFontMounts - 1);
      if (activeFontMounts === 0) {
        for (const cls of addedRootFontClasses) {
          root.classList.remove(cls);
        }
        addedRootFontClasses.clear();
      }
    };
  }, []);

  return <>{children}</>;
}

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonThemes()],
  decorators: [
    withThemeByClassName({
      themes: {
        light: "",
        dark: "dark",
      },
      defaultTheme: "light",
    }),
    (Story) => (
      <StorybookRootTypography>
        <Story />
      </StorybookRootTypography>
    ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
