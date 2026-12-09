import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ShellAccount = { id: string; displayName: string; username: string; avatarUrl: string | null };

// Never derive the profile ID from a cookie claim or a client-supplied value.
export async function getShellAccount(client: SupabaseClient): Promise<ShellAccount | null> {
  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user?.id || !user.email_confirmed_at || user.is_anonymous) return null;
    const { data, error: profileError } = await client.from("profiles").select("display_name, username, avatar_url").eq("id", user.id).maybeSingle();
    if (profileError || !data || typeof data.display_name !== "string" || typeof data.username !== "string" || (data.avatar_url !== null && typeof data.avatar_url !== "string")) return null;
    return { id: user.id, displayName: data.display_name, username: data.username, avatarUrl: data.avatar_url };
  } catch { return null; }
}
