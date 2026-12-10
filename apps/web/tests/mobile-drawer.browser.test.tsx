import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mocks = vi.hoisted(() => ({ logout: vi.fn(), theme: "system", setTheme: vi.fn() }));
vi.mock("@/components/auth/logout-button", () => ({ useLogout: () => ({ logout: mocks.logout, loading: false }) }));
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: mocks.theme, setTheme: mocks.setTheme }) }));
import { ShellAccountProvider } from "../components/shell/account-context";
import { MobileAccountDrawer } from "../components/shell/mobile-account-drawer";

test("drawer exposes identity, theme settings, keyboard dismissal and existing logout action", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => { root.render(<ShellAccountProvider account={{ id: "viewer", username: "alex", displayName: "Alex", avatarUrl: null }}><MobileAccountDrawer /></ShellAccountProvider>); });
    const trigger = document.querySelector<HTMLButtonElement>('[aria-label="Open account drawer for @alex"]')!;
    trigger.focus(); await userEvent.keyboard("{Enter}");
    const dialog = document.querySelector('[role="dialog"]')!; expect(dialog.textContent).toContain("@alex");
    const dark = dialog.querySelector<HTMLInputElement>('input[value="dark"]')!; await userEvent.click(dark); expect(mocks.setTheme).toHaveBeenCalledWith("dark");
    await userEvent.keyboard("{Escape}"); await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
    await userEvent.click(trigger); const signOut = Array.from(document.querySelectorAll("button")).find((item) => item.textContent === "Sign out")!;
    await userEvent.click(signOut); expect(mocks.logout).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); host.remove(); }
});
