import { NextResponse, type NextRequest } from "next/server";

import {
  isAnalyticsEventName,
  sanitizeHost,
  sanitizePath,
  sanitizeUtm,
} from "@/lib/analytics-shared";
import { recordAnalyticsEvent } from "@/lib/analytics";
import { getDb } from "@/lib/store/db";
import { consumeRateLimit, rateBucketForIp } from "@/lib/store/rate-limit";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Cookieless event sink. Only allow-listed event names are stored, and every
 * field is reduced to a path, host or short UTM token. No email, name, free
 * text or full referrer URL is accepted.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const text = await request.text();
    if (!text || text.length > 2048) {
      return new NextResponse(null, { status: 204 });
    }
    const body: unknown = JSON.parse(text);
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return new NextResponse(null, { status: 204 });
    }
    const record = body as Record<string, unknown>;
    const name = record.name;
    if (!isAnalyticsEventName(name)) {
      return new NextResponse(null, { status: 204 });
    }

    const db = await getDb();
    const ip =
      request.headers.get("cf-connecting-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local";
    const bucket = await rateBucketForIp("analytics", ip);
    const allowed = await consumeRateLimit(db, bucket, 120, 60 * 1000);
    if (!allowed) {
      return new NextResponse(null, { status: 204 });
    }

    await recordAnalyticsEvent(db, {
      name,
      path: sanitizePath(asString(record.path) || "/"),
      referrerHost: sanitizeHost(asString(record.referrerHost)),
      utm_source: sanitizeUtm(asString(record.utm_source)),
      utm_medium: sanitizeUtm(asString(record.utm_medium)),
      utm_campaign: sanitizeUtm(asString(record.utm_campaign)),
    });
  } catch {
    // Analytics must never surface an error to the visitor.
  }
  return new NextResponse(null, { status: 204 });
}
