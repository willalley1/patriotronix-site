import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

// Gives `next dev` the wrangler bindings (D1, R2) from wrangler.jsonc.
// Only run it in development: under Bun, AsyncLocalStorage exists globally, so
// the library's own build-time check can otherwise launch Wrangler during
// `next build` and break the build with an EPIPE.
if (process.env.NODE_ENV === "development") {
  void initOpenNextCloudflareForDev();
}

/**
 * Dev-only preview hostnames arrive from DEV_ALLOWED_ORIGIN (comma-separated).
 * Nothing is committed, and the list is empty in production.
 */
const allowedDevOrigins = (process.env.DEV_ALLOWED_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Applied to every route. `public/_headers` only covers static assets on
// Workers, so HTML responses get their headers here.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The floating dev badge sits over the board in previews; the terminal is enough.
  devIndicators: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
};

export default nextConfig;
