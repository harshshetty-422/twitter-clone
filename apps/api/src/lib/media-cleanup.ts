import { randomUUID } from "node:crypto";
import { deleteMediaImage } from "./cloudinary.js";
import type { createMediaDatabase } from "./media-database.js";

type Database = ReturnType<typeof createMediaDatabase>;

/** Recover expired assets and process at most 20 leased jobs per pass. */
export async function processMediaCleanup(db: Database, destroy = deleteMediaImage) {
  await db.recover();
  let attempted = 0; let failed = 0;
  for (let index = 0; index < 20; index++) {
    const token = randomUUID(); const job = await db.claim(token);
    if (!job) break;
    attempted++;
    let success = false;
    try { await destroy(job.public_id); success = true; } catch { failed++; }
    // Uncertain uploads remain durable even after a provider reports absence;
    // the database function retains their tombstones for future reconciliation.
    if (!await db.finish(job.asset_id, token, success)) failed++;
  }
  return { attempted, failed };
}
