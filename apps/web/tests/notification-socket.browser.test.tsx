import React, { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ made: 0, active: 0, peak: 0, subscriptions: 0 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: "a" }, access_token: "token", expires_at: Math.floor(Date.now() / 1000) + 600 } }, error: null }), onAuthStateChange: () => { mock.subscriptions++; return { data: { subscription: { unsubscribe: () => { mock.subscriptions--; } } } }; } } }) }));
vi.mock("@/lib/api-client", () => ({ createApiClient: () => ({}), apiOrigin: () => "https://example.test" }));
vi.mock("socket.io-client", () => ({ io: () => {
  mock.made++; let connected = false;
  const socket = { auth: null as unknown, on: () => socket, off: () => socket, connect: () => { if (!connected) { connected = true; mock.active++; mock.peak = Math.max(mock.peak, mock.active); } return socket; }, disconnect: () => { if (connected) { connected = false; mock.active--; } return socket; } };
  return socket;
} }));
import { QueryProvider, usePrivateSession } from "../components/query-provider";
function Logout() { const session = usePrivateSession(); return <button onClick={() => session?.deactivate()}>Logout</button>; }

test("Strict Mode maintains at most one socket and deactivation disconnects immediately", async () => {
  mock.made = 0; mock.active = 0; mock.peak = 0; mock.subscriptions = 0;
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<StrictMode><QueryProvider userId="a"><Logout /></QueryProvider></StrictMode>));
    expect(mock.active).toBe(1); expect(mock.peak).toBe(1); expect(mock.subscriptions).toBe(1);
    await userEvent.click(host.querySelector("button")!); expect(mock.active).toBe(0);
  } finally { await act(async () => root.unmount()); host.remove(); }
  expect(mock.active).toBe(0); expect(mock.subscriptions).toBe(0);
});
