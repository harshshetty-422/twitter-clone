import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const imageRow = z.object({ post_id: z.string().uuid(), image_url: z.string().url(), image_alt_text: z.string().nullable() });
export async function getPostImages(db: SupabaseClient, ids: string[]) {
  if (!ids.length) return new Map<string, { url: string; altText: string | null }>();
  const result = await db.rpc("post_image_summaries", { p_post_ids: ids });
  const parsed = z.array(imageRow).max(ids.length).safeParse(result.data);
  if (result.error || !parsed.success) return null;
  const images = new Map<string, { url: string; altText: string | null }>();
  for (const row of parsed.data) {
    if (!ids.includes(row.post_id) || images.has(row.post_id)) return null;
    images.set(row.post_id, { url: row.image_url, altText: row.image_alt_text });
  }
  return images;
}
