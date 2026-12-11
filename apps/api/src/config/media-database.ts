import { X509Certificate } from "node:crypto";
import type { PoolConfig } from "pg";

// Only the shared session pooler is supported. Never pass a connection string
// to pg: URL query parameters can override independently supplied TLS settings.
export function getMediaDatabaseConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig | null {
  const { MEDIA_DATABASE_URL: raw, MEDIA_DATABASE_PASSWORD: password, MEDIA_DATABASE_CA: ca } = env;
  if (!raw && !password && !ca) return null;
  if (!raw || !password || !ca) throw new Error("Invalid media database configuration");
  try {
    const url = new URL(raw);
    const certificate = new X509Certificate(ca);
    const user = decodeURIComponent(url.username);
    if (url.protocol !== "postgresql:" || !/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) ||
        url.port !== "5432" || url.pathname !== "/postgres" || !/^media_backend\.[a-z0-9]+$/.test(user) ||
        url.password || url.search || url.hash || !certificate.ca) throw new Error();
    return { host: url.hostname, port: 5432, database: "postgres", user, password,
      ssl: { ca, rejectUnauthorized: true }, max: 2, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 };
  } catch { throw new Error("Invalid media database configuration"); }
}
