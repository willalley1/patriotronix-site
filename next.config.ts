import type { NextConfig } from "next";

/**
 * Dev-only preview hostnames arrive from DEV_ALLOWED_ORIGIN (comma-separated).
 * Nothing is committed, and the list is empty in production.
 */
const allowedDevOrigins = (process.env.DEV_ALLOWED_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The floating dev badge sits over the board in previews; the terminal is enough.
  devIndicators: false,
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
};

export default nextConfig;
