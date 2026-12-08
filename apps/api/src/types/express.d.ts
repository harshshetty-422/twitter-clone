import type { SupabaseClient } from "@supabase/supabase-js";

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; supabase: SupabaseClient };
    }
  }
}

export {};
