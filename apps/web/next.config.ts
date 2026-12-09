import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  // Confirmation codes in query strings must not enter development request logs.
  logging: { incomingRequests: { ignore: [/^\/auth\/(?:confirm|recovery)(?:\?|$)/] } },
};

export default nextConfig;
