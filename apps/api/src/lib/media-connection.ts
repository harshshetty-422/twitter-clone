import { Pool, type PoolConfig } from "pg";
import { getMediaDatabaseConfig } from "../config/media-database.js";
import { createMediaDatabase } from "./media-database.js";
import { processMediaCleanup } from "./media-cleanup.js";
import { X509Certificate } from "node:crypto";

type PoolLike = { query(sql: string, values?: unknown[]): Promise<{ rows: unknown[] }>; end(): Promise<void> };
export function createMediaConnection(config: PoolConfig, makePool: (config: PoolConfig) => PoolLike = (settings) => {
  const pool = new Pool(settings);
  // Idle connections can fail independently of a query; never log their details.
  pool.on("error", () => {});
  return pool;
}) {
  const ssl = config.ssl;
  try {
    if (config.connectionString || !config.host || !/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(config.host) || config.port !== 5432 || config.database !== "postgres" ||
        typeof config.user !== "string" || !/^media_backend\.[a-z0-9]+$/.test(config.user) || typeof config.password !== "string" || !config.password ||
        typeof ssl !== "object" || !ssl || ssl.rejectUnauthorized !== true || typeof ssl.ca !== "string" || !new X509Certificate(ssl.ca).ca ||
        ssl.checkServerIdentity || ssl.servername || config.max !== 2) throw new Error();
  } catch { throw new Error("Invalid media database configuration"); }
  const pool = makePool(config);
  const database = createMediaDatabase({ query: (sql, values) => pool.query(sql, values) });
  let closing: Promise<void> | undefined;
  return {
    database,
    cleanup: () => processMediaCleanup(database),
    close: () => closing ??= pool.end(),
  };
}

let connection: ReturnType<typeof createMediaConnection> | undefined;
export function getMediaConnection() {
  if (connection) return connection;
  const config = getMediaDatabaseConfig();
  if (!config) throw new Error("Media database is not configured");
  return connection = createMediaConnection(config);
}
export async function closeMediaConnection() { if (connection) await connection.close(); }
