import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const summarySchema = z.object({ post_id: z.string().uuid(), like_count: z.number().int().nonnegative().safe(), is_liked: z.boolean() });
export async function getLikeSummaries(client: SupabaseClient, ids: string[]) {
  if (!ids.length) return new Map<string, { likeCount: number; isLiked: boolean }>();
  const result = await client.rpc("post_like_summaries", { p_post_ids: ids });
  const parsed = z.array(summarySchema).safeParse(result.data);
  if (result.error || !parsed.success || parsed.data.length !== ids.length || new Set(ids).size !== ids.length) return null;
  const summaries = new Map(parsed.data.map((row) => [row.post_id, { likeCount: row.like_count, isLiked: row.is_liked }]));
  return summaries.size === ids.length && ids.every((id) => summaries.has(id)) ? summaries : null;
}
