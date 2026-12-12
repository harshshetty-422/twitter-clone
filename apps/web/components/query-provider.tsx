"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/query-client";
import { createPrivateQuerySession, observePrivateSession } from "@/lib/private-query-session";
import { createApiClient } from "@/lib/api-client";
import { createClient } from "@/lib/supabase/client";
import { createNotificationInvalidator } from "@/lib/notification-cache";
import { createNotificationSocket } from "@/lib/notification-socket";

type PrivateContext = { userId: string; deactivate: () => void; api: ReturnType<typeof createApiClient>; isActive: () => boolean; guard: ReturnType<typeof createPrivateQuerySession>["guard"] };
const Context = createContext<PrivateContext | null>(null);
export function usePrivateSession() { return useContext(Context); }

export function QueryProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const router = useRouter();
  const [client] = useState(createQueryClient);
  const [active, setActive] = useState(true);
  const [session] = useState(() => createPrivateQuerySession(userId, client, () => setActive(false)));
  const [api] = useState(() => createApiClient(userId, undefined, session.isActive));
  const cleanupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
    let unsubscribe: (() => void) | undefined;
    let stopSocket: (() => void) | undefined;
    let channel: BroadcastChannel | null = null;
    try { if (typeof BroadcastChannel !== "undefined") channel = new BroadcastChannel("twitter-clone-session-changes"); } catch { /* Cross-tab notification is unavailable. */ }
    if (channel) channel.onmessage = (event) => {
      if (event.data === "logout" && session.isActive()) {
        session.deactivate(); router.refresh();
      }
    };
    try {
      const auth = createClient().auth;
      const socket = createNotificationSocket({ userId, lease: session, auth, invalidate: createNotificationInvalidator(client, userId, session) });
      stopSocket = () => socket.stop();
      const removeDeactivate = session.onDeactivate(stopSocket);
      const unsubscribeAuth = observePrivateSession(auth, session, () => router.refresh(), () => socket.tokenRefreshed());
      unsubscribe = () => { unsubscribeAuth(); removeDeactivate(); };
      socket.start();
    } catch { session.deactivate(); }
    return () => {
      stopSocket?.();
      unsubscribe?.();
      channel?.close();
      // React Strict Mode replays effects; cancel this disposal if remounted.
      cleanupTimer.current = setTimeout(() => session.deactivate(), 0);
    };
  }, [router, session, userId, client]);
  if (!active) return <main className="p-6"><p role="status">Your session changed. Please wait.</p></main>;
  return <Context.Provider value={{ userId, deactivate: session.deactivate, isActive: session.isActive, guard: session.guard, api }}><QueryClientProvider client={client}>{children}</QueryClientProvider></Context.Provider>;
}
