import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { CaptchaChallenge, captchaRequired } from "../components/auth/captcha-challenge";
import { LoginForm } from "../components/auth/login-form";
import { RegistrationForm } from "../components/auth/registration-form";
import { ForgotPasswordForm } from "../components/auth/forgot-password-form";
import { page } from "vitest/browser";

const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

test.skipIf(captchaRequired)("disabled CAPTCHA does not render a widget or request the provider script", async () => {
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host); const change = vi.fn();
  try {
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={0} />));
    expect(host.children).toHaveLength(0);
    expect(document.querySelector('script[data-turnstile="true"]')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test.skipIf(!captchaRequired || Boolean(key))("missing site key fails closed", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<CaptchaChallenge onChange={() => {}} resetKey={0} />));
    expect(host.textContent).toContain("security check is unavailable");
    expect(document.querySelector('script[data-turnstile="true"]')).toBeNull();
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test.skipIf(!captchaRequired || !key)("widget handles expiration, errors, retry, reset and stale callbacks", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const change = vi.fn(); const remove = vi.fn(); let options: Record<string, unknown> = {};
  const render = vi.fn((_element: HTMLElement, opts: Record<string, unknown>) => { options = opts; return "widget"; });
  window.turnstile = { render, remove };
  try {
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={0} />));
    expect(render).toHaveBeenCalledTimes(1);
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={0} />));
    expect(render).toHaveBeenCalledTimes(1);
    await act(async () => (options.callback as (token: string) => void)("token"));
    expect(change).toHaveBeenLastCalledWith("token");
    await act(async () => (options["expired-callback"] as () => void)());
    expect(change).toHaveBeenLastCalledWith("");
    await act(async () => (options["error-callback"] as () => void)());
    expect(host.textContent).toContain("security check is unavailable");
    await act(async () => host.querySelector("button")!.click());
    expect(remove).toHaveBeenCalledWith("widget"); expect(render).toHaveBeenCalledTimes(2);
    const stale = options.callback as (token: string) => void;
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={1} />));
    expect(render).toHaveBeenCalledTimes(3);
    const count = change.mock.calls.length;
    await act(async () => stale("stale")); expect(change).toHaveBeenCalledTimes(count);
  } finally { await act(async () => root.unmount()); host.remove(); delete window.turnstile; }
  expect(remove).toHaveBeenCalledTimes(3);
});

test.skipIf(!captchaRequired || !key)("script load failure offers retry and listeners are cleaned up", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const change = vi.fn();
  try {
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={0} />));
    const script = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]')!;
    expect(script).toBeTruthy();
    await act(async () => script.dispatchEvent(new Event("error")));
    expect(host.textContent).toContain("security check is unavailable");
    await act(async () => host.querySelector("button")!.click());
    expect(document.querySelectorAll('script[data-turnstile="true"]')).toHaveLength(1);
    await act(async () => root.unmount());
    const count = change.mock.calls.length;
    script.dispatchEvent(new Event("error")); expect(change).toHaveBeenCalledTimes(count);
  } finally { document.querySelector('script[data-turnstile="true"]')?.remove(); host.remove(); }
});

test.skipIf(!captchaRequired || !key)("widget rendering errors fail closed and can be retried", async () => {
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const change = vi.fn(); const render = vi.fn().mockImplementationOnce(() => { throw new Error("provider failure"); }).mockReturnValue("widget");
  window.turnstile = { render, remove: vi.fn() };
  try {
    await act(async () => root.render(<CaptchaChallenge onChange={change} resetKey={0} />));
    expect(change).toHaveBeenLastCalledWith(""); expect(host.textContent).toContain("security check is unavailable");
    await act(async () => host.querySelector("button")!.click());
    expect(render).toHaveBeenCalledTimes(2); expect(host.textContent).not.toContain("security check is unavailable");
  } finally { await act(async () => root.unmount()); host.remove(); delete window.turnstile; }
});

for (const kind of ["login", "registration", "recovery"] as const) {
  test.skipIf(!captchaRequired || !key)(`${kind} blocks requests until a token is available`, async () => {
    const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
    const submit = vi.fn(async () => false); let options: Record<string, unknown> = {};
    window.turnstile = { render: (_element, opts) => { options = opts; return "widget"; }, remove: vi.fn() };
    try {
      await act(async () => root.render(kind === "login" ? <LoginForm submit={submit} /> : kind === "registration" ? <RegistrationForm submit={submit} /> : <ForgotPasswordForm submit={submit} />));
      await page.getByLabelText("Email address").fill("user@example.com");
      if (kind !== "recovery") await page.getByLabelText("Password", { exact: true }).fill("Password123!");
      if (kind === "registration") await page.getByLabelText("Confirm password").fill("Password123!");
      await act(async () => host.querySelector("form")!.requestSubmit());
      expect(submit).not.toHaveBeenCalled(); expect(host.textContent).toContain("Complete the security check");
      await act(async () => (options.callback as (token: string) => void)("test-token"));
      await act(async () => host.querySelector("form")!.requestSubmit());
      expect(submit).toHaveBeenCalledTimes(1);
    } finally { await act(async () => root.unmount()); host.remove(); delete window.turnstile; }
  });
}
