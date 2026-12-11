import assert from "node:assert/strict";
import { rootCertificates } from "node:tls";
import test from "node:test";
import { getMediaDatabaseConfig } from "../src/config/media-database.js";
import { createMediaConnection } from "../src/lib/media-connection.js";

const env = { MEDIA_DATABASE_URL: "postgresql://media_backend.testref@aws-0-us-east-1.pooler.supabase.com:5432/postgres", MEDIA_DATABASE_PASSWORD: "synthetic-password", MEDIA_DATABASE_CA: rootCertificates[0]! };

test("media connection requires an explicit verified session pooler configuration", () => {
  assert.equal(getMediaDatabaseConfig({}), null);
  for (const bad of [{ ...env, MEDIA_DATABASE_CA: "invalid" }, { ...env, MEDIA_DATABASE_PASSWORD: "" }, { ...env, MEDIA_DATABASE_URL: `${env.MEDIA_DATABASE_URL}?sslmode=disable` }, { ...env, MEDIA_DATABASE_URL: env.MEDIA_DATABASE_URL.replace(":5432", ":6543") }, { ...env, MEDIA_DATABASE_URL: env.MEDIA_DATABASE_URL.replace("media_backend", "postgres") }, { ...env, MEDIA_DATABASE_URL: env.MEDIA_DATABASE_URL.replace("supabase.com", "supabase.com.attacker.test") }]) assert.throws(() => getMediaDatabaseConfig(bad), /Invalid media database configuration/);
  const config = getMediaDatabaseConfig(env)!;
  assert.equal(config.host, "aws-0-us-east-1.pooler.supabase.com"); assert.equal(config.max, 2);
  assert.equal(typeof config.ssl, "object");
  if (typeof config.ssl !== "object") throw new Error("TLS required");
  assert.equal(config.ssl.rejectUnauthorized, true); assert.equal(config.ssl.ca, env.MEDIA_DATABASE_CA);
  assert.equal(config.ssl.checkServerIdentity, undefined);
  assert.equal(config.connectionString, undefined);
});

test("provider connects the adapter and cleanup lazily and closes once", async () => {
  let ended = 0; const calls: string[] = [];
  const connection = createMediaConnection(getMediaDatabaseConfig(env)!, () => ({
    query: async (sql) => { calls.push(sql); if (sql.includes("current_user")) return { rows: [{ role_ok: true, claim_ok: true, table_read: false }] }; if (sql.includes("recover")) return { rows: [{ recovered: 0 }] }; return { rows: [] }; },
    end: async () => { ended++; },
  }));
  assert.equal(calls.length, 0); assert.equal(await connection.database.verifyAccess(), true);
  assert.deepEqual(await connection.cleanup(), { attempted: 0, failed: 0 });
  await Promise.all([connection.close(), connection.close()]); assert.equal(ended, 1);
  assert.equal(calls.some((sql) => sql.includes("media_claim")), true);
});
