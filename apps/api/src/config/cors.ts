// No production fallback: a malformed or absent origin disables browser access.
export function getFrontendOrigin(): string | null {
  const configured = process.env.FRONTEND_ORIGIN;
  if (!configured) return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
  try {
    const url = new URL(configured);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash || (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && local && url.protocol === "http:"))) return null;
    return url.origin;
  } catch { return null; }
}
