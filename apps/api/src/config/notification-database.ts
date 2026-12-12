import { X509Certificate } from "node:crypto";
import type { ClientConfig } from "pg";

export function getNotificationDatabaseConfig(env: NodeJS.ProcessEnv = process.env): ClientConfig | null {
  const { NOTIFICATION_DATABASE_URL: raw, NOTIFICATION_DATABASE_PASSWORD: password, NOTIFICATION_DATABASE_CA: ca } = env;
  if (!raw && !password && !ca) return null;
  if (!raw || !password || !ca) throw new Error("Invalid notification database configuration");
  try {
    const url = new URL(raw); const user = decodeURIComponent(url.username);
    if (url.protocol !== "postgresql:" || !/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) || url.port !== "5432" || url.pathname !== "/postgres" || !/^notification_listener\.[a-z0-9]+$/.test(user) || url.password || url.search || url.hash || !new X509Certificate(ca).ca) throw new Error();
    return { host: url.hostname, port: 5432, database: "postgres", user, password, ssl: { ca, rejectUnauthorized: true }, connectionTimeoutMillis: 10_000, keepAlive: true };
  } catch { throw new Error("Invalid notification database configuration"); }
}
