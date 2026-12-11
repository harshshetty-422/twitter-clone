import { app } from "./app.js";
import { getCloudinaryConfig } from "./config/cloudinary.js";
import { getMediaDatabaseConfig } from "./config/media-database.js";
import { createMediaCleanupWorker } from "./lib/media-cleanup-worker.js";
import { closeMediaConnection, getMediaConnection } from "./lib/media-connection.js";
const port = Number(process.env.PORT ?? 3001);

const cleanup = createMediaCleanupWorker({
  run: async () => {
    const result = await getMediaConnection().cleanup();
    if (result.failed) console.warn("Some media cleanup jobs will be retried.");
  },
  onError: () => console.error("Media cleanup pass failed; it will be retried."),
});
const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
  try {
    if (getCloudinaryConfig() && getMediaDatabaseConfig()) cleanup.start();
  } catch {
    console.error("Media cleanup is unavailable due to configuration.");
  }
});

let shuttingDown = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => {
  if (shuttingDown) return;
  shuttingDown = true;
  const httpClosed = new Promise<void>((resolve) => { server.close(() => resolve()); });
  void Promise.all([cleanup.stop(), httpClosed]).then(() => closeMediaConnection()).catch(() => { process.exitCode = 1; });
});
