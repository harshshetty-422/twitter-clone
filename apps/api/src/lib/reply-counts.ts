import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const countSchema = z.object({ post_id: z.string().uuid(), reply_count: z.number().int().nonnegative().safe() });

// Fail closed if a response is truncated, duplicated, malformed or unrelated.
export async function getReplyCounts(client: SupabaseClient, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  if (ids.length > 20 || new Set(ids).size !== ids.length) return null;
  const result = await client.rpc("post_reply_counts", { p_post_ids: ids });
  const rows = z.array(countSchema).safeParse(result.data);
  if (result.error || !rows.success || rows.data.length !== ids.length) return null;
  const counts = new Map(rows.data.map((row) => [row.post_id, row.reply_count]));
  return counts.size === ids.length && ids.every((id) => counts.has(id)) ? counts : null;
}
