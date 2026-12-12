import { Client, type ClientConfig } from "pg";
import { z } from "zod";

const recipient = z.string().uuid();
export const notificationChannel = "notification_changes";

type ListenerClient = Pick<Client, "on" | "connect" | "query" | "end">;
export function createNotificationListener(config: ClientConfig, changed: (id: string) => void, recovered: () => void, makeClient: (config: ClientConfig) => ListenerClient = (settings) => new Client(settings)) {
  let client: ListenerClient | undefined; let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false; let attempts = 0; let generation = 0;
  async function connect() {
    if (stopped) return;
    const current = ++generation; const connection = makeClient(config); client = connection;
    let failed = false;
    const fail = () => {
      if (failed || stopped || current !== generation) return;
      failed = true; console.warn("[notifications] Database listener disconnected or unavailable; retrying."); client = undefined; void connection.end().catch(() => {});
      const delay = Math.min(30_000, 500 * 2 ** Math.min(attempts++, 6));
      timer = setTimeout(() => { timer = undefined; void connect(); }, delay * (0.5 + Math.random() * 0.5));
    };
    connection.on("error", fail); connection.on("end", fail);
    connection.on("notification", (message) => {
      if (stopped || failed || current !== generation || message.channel !== notificationChannel) return;
      const value = recipient.safeParse(message.payload);
      if (value.success) changed(value.data.toLowerCase());
    });
    try {
      await connection.connect();
      if (stopped || failed || current !== generation) { await connection.end().catch(() => {}); return; }
      await connection.query("LISTEN notification_changes");
      if (stopped || failed || current !== generation) { await connection.end().catch(() => {}); return; }
      attempts = 0;
      console.info("[notifications] Database listener connected and subscribed.");
      recovered();
    } catch { fail(); }
  }
  return {
    start: () => { if (!stopped && !client && !timer) void connect(); },
    stop: async () => { stopped = true; generation++; if (timer) clearTimeout(timer); timer = undefined; const active = client; client = undefined; if (active) await active.end().catch(() => {}); },
  };
}
