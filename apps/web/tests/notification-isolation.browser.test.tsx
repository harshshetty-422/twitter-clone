import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

const mock = vi.hoisted(() => ({ current: "b", activeSockets: 0, sockets: [] as Array<{ changed?: () => void; stopped: boolean }>, hold: false, release: undefined as undefined | (() => void) }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/notifications" }));
const router = { refresh: () => {} };
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: mock.current }, access_token: "mock-token", expires_at: Math.floor(Date.now() / 1000) + 600 } }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) }));
vi.mock("socket.io-client", () => ({ io: () => {
  const record: { changed?: () => void; stopped: boolean } = { stopped: false }; mock.sockets.push(record); let connected = false;
  const socket = { auth: undefined as unknown, on: (event: string, fn: () => void) => { if (event === "notifications:changed") record.changed = fn; return socket; }, off: () => socket,
    connect: () => { if (!connected) { connected = true; mock.activeSockets++; } return socket; },
    disconnect: () => { if (connected) { connected = false; record.stopped = true; mock.activeSockets--; } return socket; } };
  return socket;
} }));
vi.mock("@/lib/api-client", () => ({ createApiClient: (userId: string, _unused: unknown, active: () => boolean) => ({ request: async (path: string, validate: (value: unknown) => boolean) => {
  if (mock.hold && userId === "b" && path.includes("filter=")) await new Promise<void>((resolve) => { mock.release = resolve; });
  const data = path.includes("unread-count") ? { count: userId === "a" ? 2 : 7 } : { items: [{ id: userId === "a" ? "11111111-1111-4111-8111-111111111111" : "22222222-2222-4222-8222-222222222222", type: "follow", postId: null, replyId: null, isRead: false, createdAt: "2026-12-01T00:00:00Z", actor: { id: "33333333-3333-4333-8333-333333333333", username: userId === "a" ? "alice" : "bob", displayName: userId === "a" ? "Alice actor" : "Bob actor", avatarUrl: null } }], nextCursor: null };
  if (!active()) throw new Error("cancelled"); if (!validate(data)) throw new Error("invalid response"); return data;
} }), apiOrigin: () => "https://example.test" }));
import { QueryProvider, usePrivateSession } from "../components/query-provider";
import { NotificationsView } from "../components/notifications/notifications-view";
import { ShellNavigation } from "../components/shell/shell-navigation";

let observedClient: QueryClient;
function SessionContents() { const session = usePrivateSession(); const client = useQueryClient(); useEffect(() => { observedClient = client; }, [client]); return <><button onClick={() => session?.deactivate()}>End session</button><ShellNavigation placement="desktop" username={session?.userId ?? ""} /><NotificationsView /></>; }

test("B logout, A login and B return isolate notification data and delayed work", async () => {
  mock.current = "b"; mock.activeSockets = 0; mock.sockets = []; mock.hold = false; mock.release = undefined;
  const errors: unknown[][] = []; const previousError = console.error; console.error = (...args: unknown[]) => { if (args[0] !== "The current testing environment is not configured to support act(...)") errors.push(args); };
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  const render = (id: string) => root.render(<QueryProvider key={id} userId={id}><SessionContents /></QueryProvider>);
  try {
    await act(async () => render("b"));
    await vi.waitFor(() => expect(host.textContent).toContain("Bob actor"));
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Notifications, 7 unread"]')).not.toBeNull());
    const bClient = observedClient; const oldSocket = mock.sockets.at(-1)!;
    mock.hold = true; await act(async () => { oldSocket.changed?.(); }); await vi.waitFor(() => expect(mock.release).toBeDefined());
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "End session")!);
    expect(host.textContent).not.toContain("Bob actor"); expect(host.querySelector('[aria-label="Notifications, 7 unread"]')).toBeNull();
    expect(mock.activeSockets).toBe(0); expect(bClient.getQueryCache().getAll()).toHaveLength(0);
    mock.current = "a"; await act(async () => render("a"));
    await vi.waitFor(() => expect(host.textContent).toContain("Alice actor"));
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Notifications, 2 unread"]')).not.toBeNull());
    expect(host.textContent).not.toContain("Bob actor"); expect(host.querySelector('[aria-label="Notifications, 7 unread"]')).toBeNull();
    await act(async () => { mock.release?.(); oldSocket.changed?.(); });
    expect(host.textContent).toContain("Alice actor"); expect(host.textContent).not.toContain("Bob actor");
    await userEvent.click(Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "End session")!);
    mock.hold = false; mock.current = "b"; await act(async () => render("b"));
    await vi.waitFor(() => expect(host.textContent).toContain("Bob actor"));
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Notifications, 7 unread"]')).not.toBeNull());
    expect(host.textContent).not.toContain("Alice actor"); expect(mock.activeSockets).toBe(1); expect(errors).toEqual([]);
  } finally { await act(async () => root.unmount()); console.error = previousError; host.remove(); }
});
