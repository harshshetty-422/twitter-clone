import { io, type Socket } from "socket.io-client";
import { apiOrigin } from "@/lib/api-client";
import type { createClient } from "@/lib/supabase/client";

type Auth = Pick<ReturnType<typeof createClient>["auth"], "getSession">;
type Transport = Pick<Socket, "auth" | "on" | "off" | "connect" | "disconnect">;
type Options = { userId: string; lease: { isActive(): boolean }; auth: Auth; invalidate(): void; makeSocket?: (origin: string) => Transport; getOrigin?: () => string };

export function createNotificationSocket(options: Options) {
  let socket: Transport | undefined; let stopped = false; let generation = 0;
  let attemptedToken: string | undefined; let serverRetryToken: string | undefined;
  const alive = () => !stopped && options.lease.isActive();
  const authenticate = (callback: (data: object) => void) => {
    const request = ++generation;
    void options.auth.getSession().then(({ data, error }) => {
      if (!alive() || request !== generation) return;
      const session = data.session;
      if (error || !session || session.user.id !== options.userId || !session.access_token || !session.expires_at || session.expires_at * 1000 <= Date.now()) { callback({}); return; }
      attemptedToken = session.access_token;
      callback({ token: session.access_token });
    }).catch(() => { if (alive() && request === generation) callback({}); });
  };
  const onConnect = () => { if (alive()) options.invalidate(); };
  const onChanged = () => { if (alive()) options.invalidate(); };
  const onDisconnect = (reason: string) => {
    if (!alive() || reason !== "io server disconnect" || !socket || !attemptedToken || serverRetryToken === attemptedToken) return;
    serverRetryToken = attemptedToken;
    socket.connect();
  };
  return {
    start() {
      if (!alive() || socket) return;
      try {
        socket = (options.makeSocket ?? ((origin) => io(origin, { autoConnect: false, reconnection: true, transports: ["websocket"] })))(options.getOrigin?.() ?? apiOrigin());
        socket.auth = authenticate;
        socket.on("connect", onConnect); socket.on("notifications:changed", onChanged); socket.on("disconnect", onDisconnect);
        socket.connect();
      } catch { socket?.disconnect(); socket = undefined; }
    },
    tokenRefreshed() {
      if (!alive() || !socket) return;
      generation++; serverRetryToken = undefined;
      socket.disconnect(); socket.connect();
    },
    stop() {
      if (stopped) return; stopped = true; generation++;
      if (socket) { socket.off("connect", onConnect); socket.off("notifications:changed", onChanged); socket.off("disconnect", onDisconnect); socket.disconnect(); socket = undefined; }
    },
  };
}
