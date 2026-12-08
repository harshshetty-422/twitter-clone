type PublicSupabaseConfig = { url: string; publishableKey: string };

// Keep direct references so Next.js can inline public values for the browser.
export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  return validatePublicSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function validatePublicSupabaseConfig(
  url: string | undefined,
  publishableKey: string | undefined,
): PublicSupabaseConfig | null {
  if (!url || !publishableKey || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/") {
      return null;
    }
    return { url: parsed.origin, publishableKey };
  } catch {
    return null;
  }
}

export function requirePublicSupabaseConfig(): PublicSupabaseConfig {
  const config = getPublicSupabaseConfig();
  if (!config) {
    throw new Error("Supabase public configuration is missing or invalid.");
  }
  return config;
}
