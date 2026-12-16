import { app } from "./app.js";
import { getCloudinaryConfig } from "./config/cloudinary.js";
import { getMediaDatabaseConfig } from "./config/media-database.js";
import { createMediaCleanupWorker } from "./lib/media-cleanup-worker.js";
import { closeMediaConnection, getMediaConnection } from "./lib/media-connection.js";
import { createServer } from "node:http";
import { getNotificationDatabaseConfig } from "./config/notification-database.js";
import { createNotificationListener } from "./lib/notification-listener.js";
import { createNotificationSockets } from "./lib/notification-sockets.js";
import { createServerShutdown } from "./lib/server-shutdown.js";
import { safeLog } from "./lib/log-redaction.js";
const port = Number(process.env.PORT ?? 3001);

const cleanup = createMediaCleanupWorker({
  run: async () => {
    const result = await getMediaConnection().cleanup();
    if (result.failed) safeLog("warn", "Some media cleanup jobs will be retried.");
  },
  onError: () => safeLog("error", "Media cleanup pass failed; it will be retried."),
});
const server = createServer(app);
const sockets = createNotificationSockets(server);
let listener: ReturnType<typeof createNotificationListener> | undefined;
server.listen(port, () => {
  safeLog("log", `API listening on http://localhost:${port}`);
  try {
    if (getCloudinaryConfig() && getMediaDatabaseConfig()) cleanup.start();
  } catch {
    safeLog("error", "Media cleanup is unavailable due to configuration.");
  }
  try {
    const config = getNotificationDatabaseConfig();
    if (config) { listener = createNotificationListener(config, sockets.changed, sockets.recovered); listener.start(); }
  } catch { safeLog("error", "Notification listener is unavailable due to configuration."); }
});

let shuttingDown = false;
const shutdown = createServerShutdown(cleanup, sockets, () => listener, closeMediaConnection);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => {
  if (shuttingDown) return;
  shuttingDown = true;
  // Socket.io closes its attached HTTP server; do not close it a second time.
  void shutdown().catch(() => { process.exitCode = 1; });
});
