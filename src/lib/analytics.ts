import { allRows } from "./store/db";
import {
  isAnalyticsEventName,
  toAnalyticsRecord,
  type AnalyticsInput,
  type AnalyticsEventName,
} from "./analytics-shared";

export const ANALYTICS_RETENTION_DAYS = 90;

export async function recordAnalyticsEvent(
  db: D1Database,
  input: AnalyticsInput,
  now = Date.now(),
): Promise<void> {
  if (!isAnalyticsEventName(input.name)) {
    return;
  }
  const record = toAnalyticsRecord(input);
  await db
    .prepare(
      `INSERT INTO analytics_events
        (id, name, path, referrer_host, utm_source, utm_medium, utm_campaign, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      crypto.randomUUID(),
      record.name,
      record.path,
      record.referrer_host,
      record.utm_source,
      record.utm_medium,
      record.utm_campaign,
      now,
    )
    .run();
}

export async function recordServerEvent(
  db: D1Database,
  name: AnalyticsEventName,
  path: string,
  extra: Partial<Pick<AnalyticsInput, "referrerHost" | "utm_source" | "utm_medium" | "utm_campaign">> = {},
  now = Date.now(),
): Promise<void> {
  try {
    await recordAnalyticsEvent(db, { name, path, ...extra }, now);
  } catch {
    // Analytics must never break a store action.
  }
}

export async function cleanupOldAnalytics(db: D1Database, now = Date.now()): Promise<void> {
  const cutoff = now - ANALYTICS_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  await db.prepare("DELETE FROM analytics_events WHERE created_at < ?").bind(cutoff).run();
}

export async function countAnalyticsEvents(db: D1Database): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS c FROM analytics_events")
    .first<{ c: number }>();
  return row?.c ?? 0;
}

export async function listRecentAnalytics(
  db: D1Database,
  limit = 50,
): Promise<Array<{ name: string; path: string; created_at: number }>> {
  return allRows(db.prepare("SELECT name, path, created_at FROM analytics_events ORDER BY created_at DESC LIMIT ?").bind(limit));
}
