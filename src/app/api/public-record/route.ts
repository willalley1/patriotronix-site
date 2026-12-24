import { NextResponse } from "next/server";

import { loadPublicRecord } from "@/lib/meridian";

// Always execute so an unavailable upstream response is never prerendered or
// cached; successful live/pre-live responses set their own 30 s cache header.
export const dynamic = "force-dynamic";

/**
 * Server-side proxy for Meridian's public record status. The browser never
 * calls Meridian's public GET directly (its CORS does not allow it today), and
 * the response is narrowed so no upstream body or stack trace reaches clients.
 */
export async function GET(): Promise<NextResponse> {
  const { payload, cacheable } = await loadPublicRecord({ revalidate: 30 });
  return NextResponse.json(payload, {
    status: 200,
    headers: cacheable
      ? { "cache-control": "public, s-maxage=30, stale-while-revalidate=60" }
      : { "cache-control": "no-store" },
  });
}
