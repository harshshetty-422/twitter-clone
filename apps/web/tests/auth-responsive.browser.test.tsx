import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "system", setTheme: vi.fn() }) }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../components/auth/auth-landing-prototype", () => ({ AuthLandingPrototype: () => <div data-testid="landing" /> }));
vi.mock("../components/auth/google-sign-in", () => ({ GoogleSignIn: () => <button type="button">Continue with Google</button> }));

import { AuthShell } from "../components/auth/auth-shell";
import { BrandArtwork } from "../components/auth/brand-artwork";
import { LoginFlow } from "../components/auth/auth-flows";

function FormFixture() {
  return <form><label htmlFor="auth-responsive-email">Email address</label><input id="auth-responsive-email" /></form>;
}

test("auth shell mounts one mutually-exclusive presentation across approved breakpoints", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<AuthShell title="Sign in to Twittr" description="Description"><FormFixture /></AuthShell>));
    for (const width of [375, 390, 430, 699, 700, 768, 834, 1024, 1440]) {
      await page.viewport(width, 560);
      window.dispatchEvent(new Event("resize"));
      await vi.waitFor(() => expect(document.querySelectorAll("#auth-responsive-email")).toHaveLength(1));
      const desktop = width >= 700;
      expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
      expect(document.querySelectorAll('[data-slot="dialog-portal"]')).toHaveLength(0);
      if (!desktop) {
        expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeNull();
        expect(document.querySelectorAll("#auth-responsive-email")).toHaveLength(1);
      }
    }
  } finally { await page.viewport(1280, 720); await act(async () => root.unmount()); host.remove(); }
});

test("closing and reopening either auth route always returns to the landing route", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    for (const width of [390, 834, 1440]) for (const title of ["Sign in to Twittr", "Create your account"]) {
      await page.viewport(width, 720); window.dispatchEvent(new Event("resize")); router.push.mockClear();
      for (let cycle = 0; cycle < 5; cycle += 1) {
        await act(async () => root.render(<AuthShell title={title} description="Description"><FormFixture /></AuthShell>));
        await vi.waitFor(() => expect(document.querySelectorAll("#auth-responsive-email")).toHaveLength(1));
        const controls = Array.from(document.querySelectorAll<HTMLButtonElement>('[aria-label="Close authentication"]'));
        await act(async () => controls.at(width >= 700 ? -1 : 0)?.click());
        expect(router.push).toHaveBeenLastCalledWith("/");
        await act(async () => root.render(null));
      }
      expect(router.push).toHaveBeenCalledTimes(5);
    }
  } finally { await page.viewport(1280, 720); await act(async () => root.unmount()); host.remove(); }
});

test("desktop auth dialog clears mobile inset constraints before sizing to its content", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await page.viewport(1440, 900); window.dispatchEvent(new Event("resize"));
    await act(async () => root.render(<AuthShell title="Sign in to Twittr" description="Description"><LoginFlow /></AuthShell>));
    const dialog = document.querySelector<HTMLElement>('[data-slot="dialog-content"]')!;
    expect(dialog.className).toContain("min-[700px]:bottom-auto");
    expect(dialog.className).toContain("min-[700px]:right-auto");
    expect(dialog.className).toContain("min-[700px]:max-h-[calc(100dvh-2rem)]");
    expect(dialog.className).not.toContain("min(760px");
  } finally { await page.viewport(1280, 720); await act(async () => root.unmount()); host.remove(); }
});

test("brand illumination resumes after a history restoration and responds to input-mode changes", async () => {
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  const listeners = new Map<string, Set<() => void>>();
  const media = new Map<string, boolean>([["(prefers-reduced-motion: reduce)", false], ["(pointer: fine)", true]]);
  window.matchMedia = ((query: string) => ({ get matches() { return media.get(query) ?? false; }, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: (_: string, listener: () => void) => { const set = listeners.get(query) ?? new Set(); set.add(listener); listeners.set(query, set); }, removeEventListener: (_: string, listener: () => void) => listeners.get(query)?.delete(listener), dispatchEvent: () => true })) as unknown as typeof window.matchMedia;
  const raf = vi.fn(() => 7); const cancel = vi.fn(); window.requestAnimationFrame = raf; window.cancelAnimationFrame = cancel;
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<BrandArtwork />));
    await act(async () => window.dispatchEvent(new PointerEvent("pointermove", { clientX: 100, clientY: 100 })));
    expect(raf).toHaveBeenCalledTimes(1);
    await act(async () => window.dispatchEvent(new Event("pageshow")));
    expect(cancel).toHaveBeenCalled(); expect(raf).toHaveBeenCalledTimes(2);
    media.set("(pointer: fine)", false); listeners.get("(pointer: fine)")?.forEach((listener) => listener());
    expect(host.querySelector('use[stroke^="url"]')?.getAttribute("style")).toContain("0.28");
    media.set("(pointer: fine)", true); listeners.get("(pointer: fine)")?.forEach((listener) => listener());
    await act(async () => window.dispatchEvent(new PointerEvent("pointermove", { clientX: 120, clientY: 120 })));
    expect(host.querySelector('use[stroke^="url"]')?.getAttribute("style")).toContain("1");
  } finally { await act(async () => root.unmount()); host.remove(); window.matchMedia = originalMatchMedia; window.requestAnimationFrame = originalRaf; window.cancelAnimationFrame = originalCancel; }
});
