import type { SupabaseClient } from "@supabase/supabase-js";
import type { validateMediaImage } from "../lib/media-image.js";
import type { MediaOperation } from "../middleware/media-upload.js";

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; emailVerified: boolean; supabase: SupabaseClient };
      mediaUpload?: Awaited<ReturnType<typeof validateMediaImage>>;
      mediaOperation?: MediaOperation;
    }
  }
}

export {};
