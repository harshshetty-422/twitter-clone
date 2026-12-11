import { closeMediaConnection, getMediaConnection } from "../lib/media-connection.js";

try {
  const verified = await getMediaConnection().database.verifyAccess();
  if (!verified) throw new Error("Unexpected database role");
  process.stdout.write("Restricted media database role and selected permissions verified.\n");
} catch {
  process.stderr.write("Media database identity verification failed. Check configuration and connectivity.\n");
  process.exitCode = 1;
} finally {
  try { await closeMediaConnection(); } catch { process.stderr.write("Could not close media database pool.\n"); process.exitCode = 1; }
}
